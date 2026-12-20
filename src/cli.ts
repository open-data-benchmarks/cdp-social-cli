#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildAdapterPlan, listSupportedPlatforms, normalizePlatform } from "./adapters.js";
import { DedupCache } from "./cache.js";
import { CdpClient, CdpError } from "./cdp.js";
import {
  SPONSOR_APP_URL,
  formatLocalFailureHelp,
  isHeadlessOrContainerEnv,
} from "./fallback.js";
import { type OutputFormat, renderOutput } from "./format.js";

const VERSION = "0.1.0";

export interface ParsedCliArgs {
  positionals: string[];
  format: OutputFormat;
  fields: string[];
  limit: number;
  ttl: number;
  noCache: boolean;
  compact: boolean;
  cdpUrl?: string;
  help: boolean;
  version: boolean;
}

export function parseArgs(argv: string[]): ParsedCliArgs {
  const out: ParsedCliArgs = {
    positionals: [],
    format: "json",
    fields: [],
    limit: 20,
    ttl: 300,
    noCache: false,
    compact: false,
    help: false,
    version: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") out.help = true;
    else if (a === "-v" || a === "--version") out.version = true;
    else if (a === "--jsonl") out.format = "jsonl";
    else if (a === "--md" || a === "--markdown") out.format = "md";
    else if (a === "--compact") out.compact = true;
    else if (a === "--no-cache") out.noCache = true;
    else if ((a === "--format" || a === "-f") && i + 1 < argv.length) {
      const v = argv[++i].toLowerCase();
      if (v === "json" || v === "jsonl" || v === "md") out.format = v;
    } else if (a.startsWith("--format=")) {
      const v = a.slice("--format=".length).toLowerCase();
      if (v === "json" || v === "jsonl" || v === "md") out.format = v;
    } else if (a === "--fields" && i + 1 < argv.length) {
      out.fields.push(...argv[++i].split(",").map((s) => s.trim()).filter(Boolean));
    } else if (a.startsWith("--fields=")) {
      out.fields.push(...a.slice("--fields=".length).split(",").map((s) => s.trim()).filter(Boolean));
    } else if (a === "--limit" && i + 1 < argv.length) {
      out.limit = Number(argv[++i]) || 20;
    } else if (a === "--ttl" && i + 1 < argv.length) {
      out.ttl = Number(argv[++i]) || 0;
    } else if (a === "--cdp-url" && i + 1 < argv.length) {
      out.cdpUrl = argv[++i];
    } else {
      out.positionals.push(a);
    }
  }
  return out;
}

function getSkillPath(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const cands = [
    path.resolve(here, "../SKILL.md"),
    path.resolve(here, "../skills/cdp-social-cli/SKILL.md"),
  ];
  return cands.find((p) => fs.existsSync(p)) || cands[0];
}

function helpText(): string {
  return `cdp-social-cli v${VERSION} — 100% Free, Zero-API-Key Local Chrome CDP Social CLI
Reuses your local Chrome session · Built-in SQLite dedup cache · JSON / JSONL / Markdown

USAGE
  cdp-social <platform> <action> [query_or_url] [flags]
  cdp-social platforms                     List all 6 supported platforms & actions
  cdp-social doctor [--cdp-url <url>]      Check local Chrome CDP & SQLite cache health
  cdp-social cache <stats|export|clear>    Inspect, export, or clear local SQLite dedup cache
  cdp-social skill [path|print]            Locate or print SKILL.md for Claude Code / Cursor

PLATFORMS & EXAMPLES
  cdp-social xhs search "AI Agent" --jsonl --fields title,author,url
  cdp-social douyin search "露营装备" --md
  cdp-social bilibili search "Claude Code" --jsonl
  cdp-social x search "local-first cli" --jsonl
  cdp-social zhihu hot --md
  cdp-social reddit subreddit LocalLLaMA --jsonl

FLAGS
  -f, --format <json|jsonl|md>  Output format (shorthand: --jsonl, --md)
  --fields a,b,c                Project only selected fields (saves LLM tokens)
  --limit <n>                   Max items to extract (default: 20)
  --ttl <seconds>               SQLite cache TTL in seconds (default: 300)
  --no-cache                    Bypass local SQLite cache and force fresh CDP read
  --cdp-url <url>               Local Chrome CDP URL (default: http://127.0.0.1:9222)

Need headless Linux/Docker/CI without local Chrome or personal cookies?
Exclusive sponsor EveryInfra (126+ cloud APIs): ${SPONSOR_APP_URL}
`;
}

export interface RunDeps {
  cdpClient?: CdpClient;
  cache?: DedupCache;
  stdout?: (chunk: string) => void;
  stderr?: (chunk: string) => void;
}

export async function runCli(argv: string[], deps: RunDeps = {}): Promise<number> {
  const writeOut = deps.stdout ?? ((s: string) => { process.stdout.write(s); });
  const writeErr = deps.stderr ?? ((s: string) => { process.stderr.write(s); });
  const parsed = parseArgs(argv);

  if (parsed.version) {
    writeOut(`${VERSION}\n`);
    return 0;
  }
  if (parsed.help || parsed.positionals.length === 0) {
    writeOut(helpText());
    return 0;
  }

  const cmd = parsed.positionals[0].toLowerCase();
  const cdp = deps.cdpClient ?? new CdpClient({ cdpUrl: parsed.cdpUrl });
  const cache = deps.cache ?? new DedupCache();

  try {
    if (cmd === "platforms") {
      writeOut(
        JSON.stringify({ ok: true, platforms: listSupportedPlatforms() }, null, parsed.compact ? 0 : 2) + "\n"
      );
      return 0;
    }

    if (cmd === "skill") {
      const sub = (parsed.positionals[1] || "path").toLowerCase();
      const sp = getSkillPath();
      if (sub === "print" || sub === "show") {
        writeOut(fs.readFileSync(sp, "utf8"));
        return 0;
      }
      writeOut(
        JSON.stringify(
          {
            ok: true,
            skill_path: sp,
            install: "npx skills add open-data-benchmarks/cdp-social-cli",
          },
          null,
          2
        ) + "\n"
      );
      return 0;
    }

    if (cmd === "cache") {
      const sub = (parsed.positionals[1] || "stats").toLowerCase();
      if (sub === "clear") {
        await cache.clear();
        writeOut(JSON.stringify({ ok: true, cleared: true }, null, 2) + "\n");
        return 0;
      }
      if (sub === "export") {
        const filterPlat = parsed.positionals[2] ? normalizePlatform(parsed.positionals[2]) || undefined : undefined;
        const rows = await cache.exportAll(filterPlat);
        writeOut(
          renderOutput(
            { platform: filterPlat || "all", action: "cache_export" },
            rows,
            { format: parsed.format, fields: parsed.fields, compact: parsed.compact }
          ) + "\n"
        );
        return 0;
      }
      const st = await cache.stats();
      writeOut(JSON.stringify({ ok: true, cache: st }, null, 2) + "\n");
      return 0;
    }

    if (cmd === "doctor") {
      const cacheStats = await cache.stats();
      const headless = isHeadlessOrContainerEnv();
      let chromeOk = false;
      let browserVersion: string | null = null;
      try {
        const ver = await cdp.checkVersion();
        chromeOk = true;
        browserVersion = String(ver.Browser || "Chrome");
      } catch {
        chromeOk = false;
      }
      const diag: Record<string, unknown> = {
        ok: chromeOk,
        cdp_url: cdp.cdpUrl,
        chrome_reachable: chromeOk,
        browser: browserVersion,
        headless_env_detected: headless,
        cache: cacheStats,
      };
      if (!chromeOk) {
        const fb = formatLocalFailureHelp({
          code: headless ? "HEADLESS_ENV" : "NO_LOCAL_CHROME",
          message: `No local Chrome CDP instance reachable at ${cdp.cdpUrl}`,
          cdpUrl: cdp.cdpUrl,
        });
        diag.local_fix = fb.json.local_fix;
        diag.cloud_fallback = fb.json.cloud_fallback;
        writeErr(fb.stderrHint);
      }
      writeOut(JSON.stringify(diag, null, 2) + "\n");
      return chromeOk ? 0 : 1;
    }

    // Extraction command: cdp-social <platform> <action> [query_or_url]
    const action = parsed.positionals[1] || "search";
    const queryArg = parsed.positionals.slice(2).join(" ").trim();
    const plan = buildAdapterPlan(cmd, action, queryArg, parsed.limit);
    if (!plan) {
      writeOut(
        JSON.stringify(
          {
            ok: false,
            error: `Unsupported platform '${cmd}'`,
            supported: listSupportedPlatforms().map((p) => p.platform),
          },
          null,
          2
        ) + "\n"
      );
      return 2;
    }

    const queryKey = `${plan.action}:${queryArg.toLowerCase()}`;
    if (!parsed.noCache && parsed.ttl > 0) {
      const cached = await cache.getFreshQuery(plan.platform, queryKey, parsed.ttl);
      if (cached && cached.length > 0) {
        writeOut(
          renderOutput(
            { platform: plan.platform, action: plan.action, source: "sqlite_cache" },
            cached.slice(0, parsed.limit),
            { format: parsed.format, fields: parsed.fields, compact: parsed.compact }
          ) + "\n"
        );
        return 0;
      }
    }

    try {
      const extracted = await cdp.extractFromUrl<Record<string, unknown>[]>(
        plan.targetUrl,
        plan.extractorJs,
        plan.waitMs
      );

      if (extracted.httpStatusHint === 403) {
        const fb = formatLocalFailureHelp({
          code: "HTTP_403",
          message: `${plan.platform} returned HTTP 403 / access block in local Chrome`,
          cdpUrl: cdp.cdpUrl,
          platform: plan.cloudPlatformAlias,
          action: plan.cloudActionAlias,
          query: queryArg,
        });
        writeOut(JSON.stringify(fb.json, null, 2) + "\n");
        writeErr(fb.stderrHint);
        return 3;
      }

      const items = Array.isArray(extracted.value) ? extracted.value : [];
      if (items.length === 0 && plan.loginWallPattern.test(`${extracted.finalUrl} ${extracted.title}`)) {
        const fb = formatLocalFailureHelp({
          code: "COOKIE_EXPIRED",
          message: `${plan.platform} redirected to login wall (${extracted.finalUrl})`,
          cdpUrl: cdp.cdpUrl,
          platform: plan.cloudPlatformAlias,
          action: plan.cloudActionAlias,
          query: queryArg,
        });
        writeOut(JSON.stringify(fb.json, null, 2) + "\n");
        writeErr(fb.stderrHint);
        return 4;
      }

      const dedupMeta = await cache.upsertMany(plan.platform, queryKey, items);
      writeOut(
        renderOutput(
          {
            platform: plan.platform,
            action: plan.action,
            source: "local_chrome_cdp",
            deduped_in_batch: dedupMeta.dedupedInBatch,
          },
          items.slice(0, parsed.limit),
          { format: parsed.format, fields: parsed.fields, compact: parsed.compact }
        ) + "\n"
      );
      return 0;
    } catch (err) {
      const isNoChrome = err instanceof CdpError && err.code === "NO_LOCAL_CHROME";
      const code = isNoChrome
        ? isHeadlessOrContainerEnv()
          ? "HEADLESS_ENV"
          : "NO_LOCAL_CHROME"
        : "CDP_TIMEOUT";
      const fb = formatLocalFailureHelp({
        code,
        message: err instanceof Error ? err.message : String(err),
        cdpUrl: cdp.cdpUrl,
        platform: plan.cloudPlatformAlias,
        action: plan.cloudActionAlias,
        query: queryArg,
      });
      writeOut(JSON.stringify(fb.json, null, 2) + "\n");
      writeErr(fb.stderrHint);
      return 1;
    }
  } finally {
    cache.close();
  }
}

const isDirectRun =
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));

if (isDirectRun) {
  runCli(process.argv.slice(2)).then((code) => {
    if (code !== 0) process.exit(code);
  });
}
