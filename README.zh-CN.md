<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/open-data-benchmarks/cdp-social-cli/main/assets/banner-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/open-data-benchmarks/cdp-social-cli/main/assets/banner-light.png" />
    <img alt="cdp-social-cli — Read 6 Social Feeds From Local Chrome" src="https://raw.githubusercontent.com/open-data-benchmarks/cdp-social-cli/main/assets/banner-light.png" width="100%" />
  </picture>
</p>

# cdp-social-cli

> **100% 免费、零 API Key 的本地 Chrome CDP 社媒结构化提取 CLI。**
> 直接复用你本机已登录的 Chrome 会话，一键提取 **小红书 / 抖音 / B站 / X / 知乎 / Reddit** 公开页与搜索结果，输出干净 **JSON / JSONL / Markdown**，内置 **SQLite 本地自动去重缓存** 与现成 **Claude Code / Cursor `SKILL.md`**。

[![npm version](https://img.shields.io/npm/v/cdp-social-cli?style=flat-square)](https://www.npmjs.com/package/cdp-social-cli)
[![English README](https://img.shields.io/badge/docs-English-1D4ED8?style=flat-square)](./README.md)
[![零 API Key](https://img.shields.io/badge/API_Key-100%25_%E5%85%8D%E8%B4%B9%E9%9B%B6%E5%AF%86%E9%92%A5-10B981?style=flat-square)](#30-%E7%A7%92%E4%B8%8A%E6%89%8B)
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
      <b>独家赞助：<a href="https://everyinfra.com/app?ref=d1-mag-localcli-b1&ui_locales=en">EveryInfra</a></b><br>
      需要在无头 Linux 服务器 / Docker / CI 里跑，或不想冒封号风险复用个人浏览器 Cookie？
      <a href="https://everyinfra.com/app?ref=d1-mag-localcli-b1&ui_locales=en">EveryInfra</a> 提供 <b>139 个平台（1,151 项能力）</b> 统一 REST API 与 Remote MCP，按量美元 <code>$0.56/1K</code> 起，支持单 Key 花费上限与 RPM 限流。一行免注册体验：<code>npx @everyinfra/cli sandbox</code>
    </td>
  </tr>
</table>

![cdp-social-cli Demo](./assets/demo.gif)

---

## 核心特性

- **100% 免费、零 API Key、零重依赖**：基于原生 Chrome DevTools Protocol（CDP）直连本机 Chrome，不需要下载几百 MB 浏览器二进制，不强制绑定任何云服务。
- **开箱支持 6 大社媒平台**：小红书（`xhs`）、抖音（`douyin`）、B站（`bilibili`）、X / Twitter（`x`）、知乎（`zhihu`）、Reddit（`reddit`）。
- **内置本地 SQLite 自动去重缓存**：结果自动按 `(platform, item_key)` 去重写入 `~/.cdp-social-cli/cache.sqlite`（Node `>=22.5` 直走内置 `node:sqlite`，Node 18/20 自动降级零依赖 JSON 缓存），支持 `--ttl`、`--no-cache`、`cache stats / export / clear`。
- **AI Agent 友好格式**：原生支持 `--format json`、`--jsonl`、`--md`（Markdown 清单）与 `--fields title,author,url` 裁剪字段省 Token，并内置 [`skills/` (6 项技能)](./skills/cdp-social-cli/SKILL.md) 供 Claude Code / Cursor / Codex / OpenClaw 一行加载。

---

## 30 秒上手

### 1. 用远程调试端口启动本机 Chrome

```bash
# macOS
open -a "Google Chrome" --args --remote-debugging-port=9222

# Linux
google-chrome --remote-debugging-port=9222
```

### 2. 检查本机 CDP 与 SQLite 缓存状态

```bash
npx cdp-social-cli doctor
```

### 3. 一行提取 6 平台结构化数据

```bash
# 小红书搜索 -> 精简 JSONL
npx cdp-social-cli xhs search "AI Agent" --jsonl --fields title,author,url

# 抖音搜索 -> Markdown 清单
npx cdp-social-cli douyin search "露营装备" --md

# B站搜索 -> JSONL
npx cdp-social-cli bilibili search "Claude Code" --jsonl

# X / Twitter 实时搜索与主页
npx cdp-social-cli x search "local-first cli" --jsonl
npx cdp-social-cli x profile sama --md

# 知乎热榜 -> Markdown
npx cdp-social-cli zhihu hot --md

# Reddit 子版块与搜索
npx cdp-social-cli reddit subreddit LocalLLaMA --jsonl

# 查看与导出本地 SQLite 去重缓存
npx cdp-social-cli cache stats
npx cdp-social-cli cache export xiaohongshu --jsonl
```

---

## 一行装进 Claude Code / Cursor / Codex / OpenClaw

```bash
npx skills add open-data-benchmarks/cdp-social-cli
```

## 无头服务器 / Docker / 登录态过期优雅降级

`cdp-social-cli` 专注**本机桌面免密钥自由使用**。若在 Linux 无头服务器 / Docker / CI 中未检测到本地 Chrome，或遇到目标站 `COOKIE_EXPIRED` / `HTTP 403`，终端会同时给出本地修复命令与零 Chrome 云端备选命令（[`@everyinfra/cli`](https://everyinfra.com/app?ref=d1-mag-localcli-b1&ui_locales=en)）。

## License

MIT
