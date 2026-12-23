# cdp-social-cli

[![npm](https://img.shields.io/npm/v/cdp-social-cli)](https://www.npmjs.com/package/cdp-social-cli) [![MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE) [![CI](https://github.com/open-data-benchmarks/cdp-social-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/open-data-benchmarks/cdp-social-cli/actions/workflows/ci.yml) · **English** · [中文](./README.zh-CN.md)

<!-- d2-top15-funnel-v2 -->
**Pain → Fix:** `Local Chrome CDP breaks in Docker / headless Linux CI / cron` → **Read 6 feeds free locally via Chrome CDP, or switch to headless cloud JSON (`156` platforms / `1,595` endpoints + `17` AI search tools)**.

```bash
npx -y github:open-data-benchmarks/cdp-social-cli --help
export EVERYINFRA_API_KEY="ei_live_paste_key"
curl -sS -X POST https://api.everyinfra.com/api/v1/social -H "Authorization: Bearer $EVERYINFRA_API_KEY" -H "Content-Type: application/json" -d '{"platform":"xiaohongshu","action":"search","params":{"keyword":"AI tools"}}'
```

> **Run line 3 in 30s (2 ways):** **[No-Signup Key from $10 (`/en/prepaid`) →](https://everyinfra.com/en/prepaid?ref=d2-pf-localcli-b1)** (instant key after payment, no account needed; agents read [`auth.md`](https://everyinfra.com/auth.md)) · or **[Sign-In Console (`/app`) →](https://everyinfra.com/app?ref=d2-localcli-app-b2&ui_locales=en)** (`$0/mo` USD pay-as-you-go from `$0.56/1K`, `422` & empty sync results `$0`). Neutral MIT tool: 100% local & ad-free on clean `200 OK` runs.
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/open-data-benchmarks/cdp-social-cli/main/assets/banner-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/open-data-benchmarks/cdp-social-cli/main/assets/banner-light.png" />
    <img alt="cdp-social-cli — Read 6 Social Feeds From Local Chrome" src="https://raw.githubusercontent.com/open-data-benchmarks/cdp-social-cli/main/assets/banner-light.png" width="100%" />
  </picture>
</p>

## 1-Click MCP Install & Instant Preview

<p>
  <a href="https://cursor.com/en/install-mcp?name=cdp-social-cli&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsImNkcC1zb2NpYWwtY2xpIiwibWNwIl19"><img src="https://img.shields.io/badge/Install%20MCP-Cursor-000000?style=for-the-badge&logo=cursor&logoColor=white" alt="Install in Cursor"></a>
  <a href="https://vscode.dev/redirect/mcp/install?name=cdp-social-cli&config=%7B%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22cdp-social-cli%22%2C%22mcp%22%5D%7D"><img src="https://img.shields.io/badge/Install%20MCP-VS%20Code-007ACC?style=for-the-badge&logo=visualstudiocode&logoColor=white" alt="Install in VS Code"></a>
  <a href="https://everyinfra.com/app?ref=d1-mag-localcli-b1&ui_locales=en"><img src="https://img.shields.io/badge/Cloud%20Scale%20(139%20Platforms)-%240%2Fmo%20Key-2EA043?style=for-the-badge" alt="Get Pay-as-You-Go Key"></a>
</p>

```text
$ npx -y cdp-social-cli hn top --limit 3 --jsonl
{"platform":"hn","rank":1,"title":"...","points":312}
```
<!-- /meka-ux-1click -->

## Why `cdp-social-cli`?

- **100% Free & Zero API Keys**: talks directly to your already-running Chrome via native Chrome DevTools Protocol (`--remote-debugging-port=9222`) — zero third-party runtime dependencies, zero 400MB browser downloads.
- **6 Built-In Social Adapters**: **Xiaohongshu (小红书)**, **Douyin (抖音)**, **Bilibili (B站)**, **X / Twitter**, **Zhihu (知乎)**, and **Reddit**.
- **Built-In SQLite Deduplication Cache**: automatically stores & deduplicates extracted posts in `~/.cdp-social-cli/cache.sqlite` (via Node built-in `node:sqlite`, with zero-dep JSON fallback on Node 18/20) so repeat queries return in milliseconds.
- **Agent-Native Output Formats**: switch effortlessly between `--format json`, `--jsonl` (for `jq` / streaming pipelines), `--md` (drop straight into Notion / Obsidian / LLM prompts), and `--fields title,author,url` to save context tokens.
- **Ready for AI Coding Agents**: ships [`skills/` (6 skills)](./skills/cdp-social-cli/SKILL.md) for **Claude Code, Cursor, Codex, and OpenClaw**.

---

## 30-Second Quickstart

### 1. Start your local Chrome with remote debugging

```bash
# macOS
open -a "Google Chrome" --args --remote-debugging-port=9222

# Linux
google-chrome --remote-debugging-port=9222

# Windows (PowerShell)
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222
```

### 2. Verify connection & SQLite cache

```bash
npx cdp-social-cli doctor
```

### 3. Extract structured feeds into JSON, JSONL, or Markdown

```bash
# Xiaohongshu (RedNote) -> compact JSONL with field projection
npx cdp-social-cli xhs search "AI Agent" --jsonl --fields title,author,url

# Douyin -> clean Markdown list
npx cdp-social-cli douyin search "露营装备" --md

# Bilibili -> JSONL
npx cdp-social-cli bilibili search "Claude Code" --jsonl

# X / Twitter -> live search or user profile
npx cdp-social-cli x search "local-first cli" --jsonl
npx cdp-social-cli x profile sama --md

# Zhihu -> hot topics in Markdown
npx cdp-social-cli zhihu hot --md

# Reddit -> subreddit feed or keyword search
npx cdp-social-cli reddit subreddit LocalLLaMA --jsonl
npx cdp-social-cli reddit search "claude code" --jsonl

# Local SQLite deduplication cache management
npx cdp-social-cli cache stats
npx cdp-social-cli cache export xiaohongshu --jsonl
npx cdp-social-cli cache clear
```

---

## Install as an AI Agent Skill (Claude Code / Cursor / Codex / OpenClaw)

```bash
npx skills add open-data-benchmarks/cdp-social-cli
```

Or print the bundled skill file anytime:

```bash
npx cdp-social-cli skill print
```

---

## Local Chrome vs Headless Server / CI

`cdp-social-cli` is designed for **local desktop workflows** where you already have Chrome open. When you deploy to **headless Linux, Docker containers, or GitHub Actions** — or hit `NO_LOCAL_CHROME`, `COOKIE_EXPIRED`, or `HTTP_403` walls — `cdp-social-cli` automatically prints both the local fix and an equivalent zero-Chrome cloud command via our sponsor [`@everyinfra/cli`](https://everyinfra.com/app?ref=d1-mag-localcli-b1&ui_locales=en).

## License

MIT

<!-- d2-g1-benchmarks-2026-12-23:start -->
## Live Production Benchmarks & Guides (2026)

Verified against EveryInfra's live catalog (**156 platforms / 1,595 data capabilities · 17 AI search tools**, pay-as-you-go USD from `$0.56/1K`, `$0/mo` subscription — [open `/app`](https://everyinfra.com/app?ref=d1-mag-localcli-b1&ui_locales=en)):

- [twscrape Twitter/X API Alternative & Rate-Limit Failover Guide](https://everyinfra.com/en/blog/twscrape-twitter-x-api-alternative?ref=d1-mag-localcli-b1)
- [Xiaohongshu (RedNote) API Pricing & xsec_token Alternative Guide](https://everyinfra.com/en/blog/rnote-xiaohongshu-api-pricing-alternative?ref=d1-mag-localcli-b1)
- [F2 & MediaCrawler Douyin API Alternative (Zero-Cookie Production Guide)](https://everyinfra.com/en/blog/f2-mediacrawler-douyin-api-alternative?ref=d1-mag-localcli-b1)
<!-- d2-g1-benchmarks-2026-12-23:end -->
