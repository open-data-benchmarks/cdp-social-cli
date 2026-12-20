import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface CachedItem {
  platform: string;
  item_key: string;
  query_key: string;
  title?: string;
  author?: string;
  url?: string;
  payload: Record<string, unknown>;
  fetched_at: number;
}

export interface CacheStats {
  backend: "node:sqlite" | "json-fallback";
  db_path: string;
  total_items: number;
  by_platform: Record<string, number>;
}

interface SqliteLikeDb {
  exec(sql: string): void;
  prepare(sql: string): {
    run(...params: unknown[]): unknown;
    all(...params: unknown[]): unknown[];
    get(...params: unknown[]): unknown;
  };
  close(): void;
}

export function getCacheDir(): string {
  const custom = process.env.CDP_SOCIAL_CACHE_DIR;
  if (custom && custom.trim()) return custom.trim();
  return path.join(os.homedir(), ".cdp-social-cli");
}

export function computeItemKey(platform: string, item: Record<string, unknown>): string {
  const stable =
    String(item.id || item.url || item.permalink || `${item.title || ""}|${item.author || ""}`).trim();
  return crypto.createHash("sha256").update(`${platform}:${stable}`).digest("hex").slice(0, 24);
}

/**
 * Local SQLite deduplication cache using Node's built-in `node:sqlite` (Node >= 22.5)
 * with an automatic zero-dependency JSON store fallback on Node 18 / 20.
 */
export class DedupCache {
  readonly dbPath: string;
  private sqliteDb: SqliteLikeDb | null = null;
  private backend: "node:sqlite" | "json-fallback" = "json-fallback";
  private initialized = false;

  constructor(customPath?: string) {
    const dir = getCacheDir();
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    this.dbPath = customPath || path.join(dir, "cache.sqlite");
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    try {
      const modName = "node:sqlite";
      const sqliteMod = (await import(modName)) as { DatabaseSync?: new (p: string) => SqliteLikeDb };
      if (sqliteMod.DatabaseSync) {
        const db = new sqliteMod.DatabaseSync(this.dbPath);
        db.exec(`
          CREATE TABLE IF NOT EXISTS items (
            platform TEXT NOT NULL,
            item_key TEXT NOT NULL,
            query_key TEXT NOT NULL,
            title TEXT,
            author TEXT,
            url TEXT,
            payload_json TEXT NOT NULL,
            fetched_at INTEGER NOT NULL,
            PRIMARY KEY (platform, item_key)
          );
          CREATE INDEX IF NOT EXISTS idx_items_query ON items (platform, query_key, fetched_at);
        `);
        this.sqliteDb = db;
        this.backend = "node:sqlite";
        return;
      }
    } catch {
      // Fallback cleanly on Node 18/20 where node:sqlite is unavailable
    }
    this.backend = "json-fallback";
  }

  private jsonPath(): string {
    return this.dbPath.endsWith(".json") ? this.dbPath : `${this.dbPath}.json`;
  }

  private readJsonStore(): Record<string, CachedItem> {
    const jp = this.jsonPath();
    if (!fs.existsSync(jp)) return {};
    try {
      return JSON.parse(fs.readFileSync(jp, "utf8")) as Record<string, CachedItem>;
    } catch {
      return {};
    }
  }

  private writeJsonStore(store: Record<string, CachedItem>): void {
    fs.writeFileSync(this.jsonPath(), JSON.stringify(store, null, 2) + "\n", { mode: 0o600 });
  }

  async getFreshQuery(platform: string, queryKey: string, ttlSeconds: number): Promise<Record<string, unknown>[] | null> {
    await this.init();
    if (ttlSeconds <= 0) return null;
    const cutoff = Math.floor(Date.now() / 1000) - ttlSeconds;

    if (this.sqliteDb) {
      const rows = this.sqliteDb
        .prepare(
          "SELECT payload_json FROM items WHERE platform = ? AND query_key = ? AND fetched_at >= ? ORDER BY fetched_at DESC"
        )
        .all(platform, queryKey, cutoff) as Array<{ payload_json: string }>;
      if (!rows.length) return null;
      return rows.map((r) => JSON.parse(r.payload_json) as Record<string, unknown>);
    }

    const store = this.readJsonStore();
    const matched = Object.values(store)
      .filter((it) => it.platform === platform && it.query_key === queryKey && it.fetched_at >= cutoff)
      .sort((a, b) => b.fetched_at - a.fetched_at);
    return matched.length ? matched.map((m) => m.payload) : null;
  }

  async upsertMany(
    platform: string,
    queryKey: string,
    items: Record<string, unknown>[]
  ): Promise<{ insertedOrUpdated: number; dedupedInBatch: number }> {
    await this.init();
    const now = Math.floor(Date.now() / 1000);
    const seen = new Set<string>();
    const unique: Array<{ key: string; item: Record<string, unknown> }> = [];
    for (const item of items) {
      const key = computeItemKey(platform, item);
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push({ key, item });
    }
    const dedupedInBatch = items.length - unique.length;

    if (this.sqliteDb) {
      const stmt = this.sqliteDb.prepare(`
        INSERT INTO items (platform, item_key, query_key, title, author, url, payload_json, fetched_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(platform, item_key) DO UPDATE SET
          query_key = excluded.query_key,
          title = excluded.title,
          author = excluded.author,
          url = excluded.url,
          payload_json = excluded.payload_json,
          fetched_at = excluded.fetched_at
      `);
      for (const { key, item } of unique) {
        stmt.run(
          platform,
          key,
          queryKey,
          String(item.title || ""),
          String(item.author || ""),
          String(item.url || ""),
          JSON.stringify(item),
          now
        );
      }
      return { insertedOrUpdated: unique.length, dedupedInBatch };
    }

    const store = this.readJsonStore();
    for (const { key, item } of unique) {
      store[`${platform}:${key}`] = {
        platform,
        item_key: key,
        query_key: queryKey,
        title: String(item.title || ""),
        author: String(item.author || ""),
        url: String(item.url || ""),
        payload: item,
        fetched_at: now,
      };
    }
    this.writeJsonStore(store);
    return { insertedOrUpdated: unique.length, dedupedInBatch };
  }

  async stats(): Promise<CacheStats> {
    await this.init();
    const by_platform: Record<string, number> = {};
    let total = 0;

    if (this.sqliteDb) {
      const rows = this.sqliteDb
        .prepare("SELECT platform, COUNT(*) AS cnt FROM items GROUP BY platform")
        .all() as Array<{ platform: string; cnt: number }>;
      for (const r of rows) {
        by_platform[r.platform] = Number(r.cnt);
        total += Number(r.cnt);
      }
      return { backend: this.backend, db_path: this.dbPath, total_items: total, by_platform };
    }

    const store = this.readJsonStore();
    for (const it of Object.values(store)) {
      by_platform[it.platform] = (by_platform[it.platform] || 0) + 1;
      total++;
    }
    return { backend: this.backend, db_path: this.jsonPath(), total_items: total, by_platform };
  }

  async exportAll(platformFilter?: string): Promise<Record<string, unknown>[]> {
    await this.init();
    if (this.sqliteDb) {
      const rows = platformFilter
        ? (this.sqliteDb
            .prepare("SELECT payload_json FROM items WHERE platform = ? ORDER BY fetched_at DESC")
            .all(platformFilter) as Array<{ payload_json: string }>)
        : (this.sqliteDb
            .prepare("SELECT payload_json FROM items ORDER BY fetched_at DESC")
            .all() as Array<{ payload_json: string }>);
      return rows.map((r) => JSON.parse(r.payload_json) as Record<string, unknown>);
    }

    const store = this.readJsonStore();
    return Object.values(store)
      .filter((it) => !platformFilter || it.platform === platformFilter)
      .sort((a, b) => b.fetched_at - a.fetched_at)
      .map((it) => it.payload);
  }

  async clear(): Promise<void> {
    await this.init();
    if (this.sqliteDb) {
      this.sqliteDb.exec("DELETE FROM items");
      return;
    }
    const jp = this.jsonPath();
    if (fs.existsSync(jp)) fs.unlinkSync(jp);
  }

  close(): void {
    if (this.sqliteDb) {
      this.sqliteDb.close();
      this.sqliteDb = null;
    }
  }
}
