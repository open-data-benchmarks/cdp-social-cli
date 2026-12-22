<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/open-data-benchmarks/cdp-social-cli/main/assets/banner-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/open-data-benchmarks/cdp-social-cli/main/assets/banner-light.png" />
    <img alt="cdp-social-cli — Read 6 Social Feeds From Local Chrome" src="https://raw.githubusercontent.com/open-data-benchmarks/cdp-social-cli/main/assets/banner-light.png" width="100%" />
  </picture>
</p>

# cdp-social-cli

> **100% Free, Zero-API-Key Local Chrome CDP Social CLI.**
> Reuse your own local Chrome session to extract structured **JSON / JSONL / Markdown** from **Xiaohongshu, Douyin, Bilibili, X, Zhihu, and Reddit** — with a built-in **SQLite deduplication cache** and ready-to-use **Claude Code / Cursor `SKILL.md`**.

[![npm version](https://img.shields.io/npm/v/cdp-social-cli?style=flat-square)](https://www.npmjs.com/package/cdp-social-cli)
[![中文文档](https://img.shields.io/badge/docs-%E4%B8%AD%E6%96%87-0F766E?style=flat-square)](./README.zh-CN.md)
[![Zero API Key](https://img.shields.io/badge/API_Key-None_Required-10B981?style=flat-square)](#30-second-quickstart)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](./LICENSE)

<table>
  <tr>
    <td width="252" valign="middle">
      <a href="https://everyinfra.com/app?ref=d1-mag-localcli-b1&ui_locales=en">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="./assets/sponsor-everyinfra-dark.svg">
          <source media="(prefers-color-scheme: light)" srcset="./assets/sponsor-everyinfra-light.svg">
          <img src="./assets/sponsor-everyinfra-light.svg" width="240" height="64" alt="Sponsored by EveryInfra">
        </picture>
      </a>
    </td>
    <td valign="middle">
      <b>Exclusive Sponsor: <a href="https://everyinfra.com/app?ref=d1-mag-localcli-b1&ui_locales=en">EveryInfra</a></b><br>
      Running on headless Linux, Docker, or CI — or don't want to risk personal browser cookies?
      <a href="https://everyinfra.com/app?ref=d1-mag-localcli-b1&ui_locales=en">EveryInfra</a> provides unified cloud REST &amp; Remote MCP access to <b>139 platforms (1,151 capabilities)</b>, pay-as-you-go USD from <code>$0.56/1K</code> with per-key spend caps &amp; RPM limits. Try in 1 line: <code>npx @everyinfra/cli sandbox</code>
    </td>
  </tr>
</table>

![cdp-social-cli Demo](./assets/demo.gif)

---


<!-- meka-ux-1click -->
### 1-Click MCP Install & Instant Preview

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

Verified against EveryInfra's live catalog (**145 platforms · 1,274 data capabilities · 17 AI search tools**, pay-as-you-go USD from `$0.56/1K`, `$0/mo` subscription — [open `/app`](https://everyinfra.com/app?ref=d1-mag-localcli-b1&ui_locales=en)):

- [twscrape Twitter/X API Alternative & Rate-Limit Failover Guide](https://everyinfra.com/en/blog/twscrape-twitter-x-api-alternative?ref=d1-mag-localcli-b1)
- [Xiaohongshu (RedNote) API Pricing & xsec_token Alternative Guide](https://everyinfra.com/en/blog/rnote-xiaohongshu-api-pricing-alternative?ref=d1-mag-localcli-b1)
- [F2 & MediaCrawler Douyin API Alternative (Zero-Cookie Production Guide)](https://everyinfra.com/en/blog/f2-mediacrawler-douyin-api-alternative?ref=d1-mag-localcli-b1)
<!-- d2-g1-benchmarks-2026-12-23:end -->
