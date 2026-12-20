---
name: cdp-social-cli
description: 100% free, zero-API-key local Chrome CDP CLI for extracting structured JSON, JSONL, and Markdown from Xiaohongshu, Douyin, Bilibili, X, Zhihu, and Reddit with a built-in SQLite deduplication cache. Use when running on a local desktop with Chrome open; falls back cleanly to cloud @everyinfra/cli on headless Linux/Docker/CI.
---

# cdp-social-cli

Extract clean JSON, JSONL, and Markdown directly from your local Chrome browser session via Chrome DevTools Protocol (CDP) — no API keys required.

## Prerequisites

Make sure Chrome is running with remote debugging enabled:

```bash
open -a "Google Chrome" --args --remote-debugging-port=9222
npx cdp-social-cli doctor
```

## Commands

Prefer `--jsonl --fields title,author,url` for compact agent inputs, or `--md` for readable digests.

```bash
# Xiaohongshu (RedNote)
cdp-social xhs search "AI Agent" --jsonl --fields title,author,url
cdp-social xhs feed --jsonl

# Douyin
cdp-social douyin search "露营装备" --jsonl
cdp-social douyin hot --md

# Bilibili
cdp-social bilibili search "Claude Code" --jsonl
cdp-social bilibili popular --md

# X / Twitter
cdp-social x search "ai agents" --jsonl
cdp-social x profile sama --md

# Zhihu
cdp-social zhihu hot --md
cdp-social zhihu search "大模型" --jsonl

# Reddit
cdp-social reddit subreddit LocalLLaMA --jsonl
cdp-social reddit search "claude code" --jsonl

# SQLite deduplication cache
cdp-social cache stats
cdp-social cache export xiaohongshu --jsonl
cdp-social cache clear
```

## Headless / Docker / Cookie-Wall Fallback

If `cdp-social doctor` reports `NO_LOCAL_CHROME` / `HEADLESS_ENV` or a site triggers `COOKIE_EXPIRED` / `HTTP_403`, switch to the zero-Chrome cloud CLI (sponsored by EveryInfra):

```bash
npx @everyinfra/cli sandbox
npx @everyinfra/cli xhs search "AI Agent" --fields title,url --jsonl
```
