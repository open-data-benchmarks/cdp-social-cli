import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  CdpClient,
  CdpError,
  DedupCache,
  buildAdapterPlan,
  listSupportedPlatforms,
  renderOutput,
} from "../dist/index.js";
import { parseArgs, runCli } from "../dist/cli.js";

test("all 6 neutral social adapters build valid target URLs & extractors", () => {
  const plats = listSupportedPlatforms();
  assert.equal(plats.length, 6);
  assert.equal(buildAdapterPlan("xhs", "search", "AI Agent")?.platform, "xiaohongshu");
  assert.equal(buildAdapterPlan("dy", "hot", "")?.targetUrl, "https://www.douyin.com/hot");
  assert.equal(buildAdapterPlan("bili", "search", "claude")?.platform, "bilibili");
  assert.equal(buildAdapterPlan("x", "profile", "@sama")?.targetUrl, "https://x.com/sama");
  assert.equal(buildAdapterPlan("zhihu", "hot", "")?.targetUrl, "https://www.zhihu.com/hot");
  assert.equal(buildAdapterPlan("reddit", "subreddit", "r/LocalLLaMA")?.targetUrl, "https://www.reddit.com/r/LocalLLaMA/");
});

test("DedupCache deduplicates records and serves fresh cache hits", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cdp-cache-test-"));
  const cache = new DedupCache(path.join(tmpDir, "test.sqlite"));
  try {
    const res = await cache.upsertMany("xiaohongshu", "search:ai agent", [
      { id: "n1", title: "Note 1", url: "https://xhs.test/1" },
      { id: "n1", title: "Note 1 dup", url: "https://xhs.test/1" },
      { id: "n2", title: "Note 2", url: "https://xhs.test/2" },
    ]);
    assert.equal(res.insertedOrUpdated, 2);
    assert.equal(res.dedupedInBatch, 1);

    const cached = await cache.getFreshQuery("xiaohongshu", "search:ai agent", 300);
    assert.equal(cached?.length, 2);

    const stats = await cache.stats();
    assert.equal(stats.total_items, 2);
    assert.equal(stats.by_platform.xiaohongshu, 2);
  } finally {
    cache.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("renderOutput supports json, jsonl, md, and --fields projection", () => {
  const items = [
    { id: "1", title: "Hello World", author: "alice", url: "https://example.com/1", extra: "drop" },
  ];
  const jsonl = renderOutput({ platform: "reddit", action: "search" }, items, {
    format: "jsonl",
    fields: ["title", "url"],
  });
  assert.deepEqual(JSON.parse(jsonl), { title: "Hello World", url: "https://example.com/1" });

  const md = renderOutput({ platform: "reddit", action: "search" }, items, { format: "md" });
  assert.match(md, /## reddit · search \(1 items\)/);
  assert.match(md, /1\. \[Hello World\]\(https:\/\/example\.com\/1\) — \*alice\*/);
});

test("runCli extracts via mocked CDP, caches in SQLite, and serves 2nd run from cache", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cdp-cli-test-"));
  const cache = new DedupCache(path.join(tmpDir, "cache.sqlite"));
  let cdpCalls = 0;
  const fakeCdp = {
    cdpUrl: "http://127.0.0.1:9222",
    async extractFromUrl() {
      cdpCalls++;
      return {
        finalUrl: "https://www.xiaohongshu.com/search_result?keyword=AI",
        title: "Search",
        httpStatusHint: 200,
        value: [
          { id: "a1", platform: "xiaohongshu", title: "AI Agent 实操", author: "dev", url: "https://xhs.test/a1" },
          { id: "a1", platform: "xiaohongshu", title: "AI Agent 实操", author: "dev", url: "https://xhs.test/a1" },
        ],
      };
    },
  };

  try {
    const out1 = [];
    const code1 = await runCli(["xhs", "search", "AI"], {
      cdpClient: fakeCdp,
      cache,
      stdout: (s) => out1.push(s),
    });
    assert.equal(code1, 0);
    const parsed1 = JSON.parse(out1.join(""));
    assert.equal(parsed1.source, "local_chrome_cdp");
    assert.equal(parsed1.deduped_in_batch, 1);
    assert.equal(cdpCalls, 1);

    const cache2 = new DedupCache(path.join(tmpDir, "cache.sqlite"));
    const out2 = [];
    const code2 = await runCli(["xhs", "search", "AI"], {
      cdpClient: fakeCdp,
      cache: cache2,
      stdout: (s) => out2.push(s),
    });
    assert.equal(code2, 0);
    const parsed2 = JSON.parse(out2.join(""));
    assert.equal(parsed2.source, "sqlite_cache");
    assert.equal(cdpCalls, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("runCli emits graceful EveryInfra cloud fallback on NO_LOCAL_CHROME and COOKIE_EXPIRED", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cdp-fb-test-"));
  try {
    const noChromeCdp = new CdpClient({
      cdpUrl: "http://127.0.0.1:19999",
      fetchImpl: async () => {
        throw new CdpError("NO_LOCAL_CHROME", "connect ECONNREFUSED 127.0.0.1:19999");
      },
    });
    const out1 = [];
    const err1 = [];
    const code1 = await runCli(["xhs", "search", "AI Agent", "--no-cache"], {
      cdpClient: noChromeCdp,
      cache: new DedupCache(path.join(tmpDir, "c1.sqlite")),
      stdout: (s) => out1.push(s),
      stderr: (s) => err1.push(s),
    });
    assert.equal(code1, 1);
    const j1 = JSON.parse(out1.join(""));
    assert.equal(j1.ok, false);
    assert.match(j1.cloud_fallback.equivalent_command, /npx @everyinfra\/cli xhs search "AI Agent"/);
    assert.match(j1.cloud_fallback.console, /everyinfra\.com\/app\?ref=d1-mag-localcli-b1/);
    assert.match(err1.join(""), /npx @everyinfra\/cli/);

    const loginWallCdp = {
      cdpUrl: "http://127.0.0.1:9222",
      async extractFromUrl() {
        return {
          finalUrl: "https://x.com/i/flow/login",
          title: "Sign in to X",
          httpStatusHint: 200,
          value: [],
        };
      },
    };
    const out2 = [];
    const code2 = await runCli(["x", "search", "mcp", "--no-cache"], {
      cdpClient: loginWallCdp,
      cache: new DedupCache(path.join(tmpDir, "c2.sqlite")),
      stdout: (s) => out2.push(s),
      stderr: () => {},
    });
    assert.equal(code2, 4);
    assert.equal(JSON.parse(out2.join("")).code, "COOKIE_EXPIRED");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("parseArgs handles format shorthands, fields, ttl, and cdp-url", () => {
  const p = parseArgs(["zhihu", "hot", "--md", "--limit", "10", "--ttl", "60", "--cdp-url", "http://127.0.0.1:9333"]);
  assert.equal(p.format, "md");
  assert.equal(p.limit, 10);
  assert.equal(p.ttl, 60);
  assert.equal(p.cdpUrl, "http://127.0.0.1:9333");
});
