---
name: cdp-xiaohongshu
description: 100% free, zero-API-key local Chrome CDP CLI for Xiaohongshu (RedNote) search, feeds, and note extraction into JSON/JSONL/Markdown with SQLite deduplication cache.
---
# `cdp-xiaohongshu` (via `cdp-social-cli`)

Reuse your logged-in desktop Chrome session (launched with `--remote-debugging-port=9222`) to extract structured Xiaohongshu / RedNote search & note JSON with local SQLite deduplication:

```bash
cdp-social xhs search "camping gear" --format jsonl
cdp-social xhs note "https://www.xiaohongshu.com/explore/..." --format md
```

On headless Linux/Docker/CI where local Chrome is unavailable, see the cloud fallback (`https://everyinfra.com/app?ref=d1-mag-localcli-b1&ui_locales=en`).
