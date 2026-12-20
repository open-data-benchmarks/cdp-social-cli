export interface SocialRecord {
  id: string;
  platform: string;
  title: string;
  author?: string;
  url: string;
  metrics?: Record<string, string | number>;
  excerpt?: string;
  fetched_at: string;
}

export interface SiteAdapterPlan {
  platform: string;
  action: string;
  targetUrl: string;
  waitMs: number;
  loginWallPattern: RegExp;
  extractorJs: string;
  cloudPlatformAlias: string;
  cloudActionAlias: string;
}

const PLATFORM_MAP: Record<string, string> = {
  xhs: "xiaohongshu",
  rednote: "xiaohongshu",
  xiaohongshu: "xiaohongshu",
  dy: "douyin",
  douyin: "douyin",
  bili: "bilibili",
  bilibili: "bilibili",
  x: "x",
  twitter: "x",
  zhihu: "zhihu",
  zh: "zhihu",
  reddit: "reddit",
  rd: "reddit",
};

export function normalizePlatform(raw: string): string | null {
  const key = raw.trim().toLowerCase();
  return PLATFORM_MAP[key] ?? null;
}

export function listSupportedPlatforms(): Array<{
  platform: string;
  aliases: string[];
  actions: string[];
}> {
  return [
    { platform: "xiaohongshu", aliases: ["xhs", "rednote"], actions: ["search", "feed", "note"] },
    { platform: "douyin", aliases: ["dy"], actions: ["search", "hot", "video"] },
    { platform: "bilibili", aliases: ["bili"], actions: ["search", "popular", "video"] },
    { platform: "x", aliases: ["twitter"], actions: ["search", "profile", "post"] },
    { platform: "zhihu", aliases: ["zh"], actions: ["search", "hot", "question"] },
    { platform: "reddit", aliases: ["rd"], actions: ["search", "subreddit", "post"] },
  ];
}

export function buildAdapterPlan(
  platformRaw: string,
  actionRaw: string,
  targetArg: string,
  limit = 20
): SiteAdapterPlan | null {
  const platform = normalizePlatform(platformRaw);
  if (!platform) return null;
  const action = actionRaw.trim().toLowerCase();
  const q = encodeURIComponent(targetArg.trim());
  const lim = Math.max(1, Math.min(limit, 100));

  if (platform === "xiaohongshu") {
    const targetUrl =
      action === "note" && /^https?:\/\//i.test(targetArg)
        ? targetArg
        : action === "feed"
          ? "https://www.xiaohongshu.com/explore"
          : `https://www.xiaohongshu.com/search_result?keyword=${q}&source=web_search_result_notes`;
    return {
      platform,
      action,
      targetUrl,
      waitMs: 3800,
      loginWallPattern: /\/login|请先登录|扫码登录/i,
      cloudPlatformAlias: "xhs",
      cloudActionAlias: action === "note" ? "note" : "search",
      extractorJs: `() => {
        const cards = Array.from(document.querySelectorAll('section.note-item, [class*="note-item"], a[href*="/explore/"]'));
        const seen = new Set();
        const out = [];
        for (const el of cards) {
          const linkEl = el.tagName === 'A' ? el : el.querySelector('a[href*="/explore/"], a[href*="/search_result/"]');
          const href = linkEl ? linkEl.href : '';
          if (!href || seen.has(href)) continue;
          const titleEl = el.querySelector('.title, [class*="title"], span');
          const authorEl = el.querySelector('.author .name, [class*="author"], .name');
          const likeEl = el.querySelector('.count, [class*="like"] span');
          const title = (titleEl ? titleEl.innerText : el.innerText || '').trim().split('\\n')[0].slice(0, 160);
          if (!title) continue;
          seen.add(href);
          const idMatch = href.match(/explore\\/([a-zA-Z0-9]+)/);
          out.push({
            id: idMatch ? idMatch[1] : href,
            platform: 'xiaohongshu',
            title,
            author: authorEl ? authorEl.innerText.trim().slice(0, 60) : '',
            url: href,
            metrics: likeEl ? { likes: likeEl.innerText.trim() } : {},
            fetched_at: new Date().toISOString()
          });
          if (out.length >= ${lim}) break;
        }
        return out;
      }`,
    };
  }

  if (platform === "douyin") {
    const targetUrl =
      action === "video" && /^https?:\/\//i.test(targetArg)
        ? targetArg
        : action === "hot"
          ? "https://www.douyin.com/hot"
          : `https://www.douyin.com/search/${q}?type=video`;
    return {
      platform,
      action,
      targetUrl,
      waitMs: 4000,
      loginWallPattern: /安全验证|请登录|passport\.douyin/i,
      cloudPlatformAlias: "douyin",
      cloudActionAlias: action === "video" ? "video" : action === "hot" ? "trending" : "search",
      extractorJs: `() => {
        const links = Array.from(document.querySelectorAll('a[href*="/video/"], li[class*="search"], [data-e2e*="search-result"]'));
        const seen = new Set();
        const out = [];
        for (const el of links) {
          const a = el.tagName === 'A' ? el : el.querySelector('a[href*="/video/"]');
          const href = a ? a.href : '';
          if (!href || seen.has(href)) continue;
          const text = (el.innerText || '').trim().replace(/\\s+/g, ' ');
          if (text.length < 4) continue;
          seen.add(href);
          const idMatch = href.match(/video\\/(\\d+)/);
          out.push({
            id: idMatch ? idMatch[1] : href,
            platform: 'douyin',
            title: text.slice(0, 160),
            url: href,
            fetched_at: new Date().toISOString()
          });
          if (out.length >= ${lim}) break;
        }
        return out;
      }`,
    };
  }

  if (platform === "bilibili") {
    const targetUrl =
      action === "video" && /^https?:\/\//i.test(targetArg)
        ? targetArg
        : action === "popular"
          ? "https://www.bilibili.com/v/popular/all"
          : `https://search.bilibili.com/all?keyword=${q}`;
    return {
      platform,
      action,
      targetUrl,
      waitMs: 3200,
      loginWallPattern: /passport\.bilibili\.com\/login/i,
      cloudPlatformAlias: "bilibili",
      cloudActionAlias: action === "video" ? "video" : action === "popular" ? "popular" : "search",
      extractorJs: `() => {
        const cards = Array.from(document.querySelectorAll('.bili-video-card, .video-card, a[href*="/video/BV"]'));
        const seen = new Set();
        const out = [];
        for (const el of cards) {
          const a = el.tagName === 'A' ? el : el.querySelector('a[href*="/video/BV"]');
          const href = a ? a.href.split('?')[0] : '';
          if (!href || seen.has(href)) continue;
          const titleEl = el.querySelector('h3, .bili-video-card__info--tit, .video-name');
          const authorEl = el.querySelector('.bili-video-card__info--author, .up-name');
          const title = (titleEl ? titleEl.innerText : el.innerText || '').trim().split('\\n')[0].slice(0, 160);
          if (!title) continue;
          seen.add(href);
          const bv = href.match(/(BV[0-9A-Za-z]+)/);
          out.push({
            id: bv ? bv[1] : href,
            platform: 'bilibili',
            title,
            author: authorEl ? authorEl.innerText.trim() : '',
            url: href,
            fetched_at: new Date().toISOString()
          });
          if (out.length >= ${lim}) break;
        }
        return out;
      }`,
    };
  }

  if (platform === "x") {
    const cleanHandle = targetArg.replace(/^@/, "");
    const targetUrl =
      action === "post" && /^https?:\/\//i.test(targetArg)
        ? targetArg
        : action === "profile"
          ? `https://x.com/${encodeURIComponent(cleanHandle)}`
          : `https://x.com/search?q=${q}&src=typed_query&f=live`;
    return {
      platform,
      action,
      targetUrl,
      waitMs: 4000,
      loginWallPattern: /\/i\/flow\/login|Sign in to X/i,
      cloudPlatformAlias: "x",
      cloudActionAlias: action === "profile" ? "profile" : action === "post" ? "post" : "search",
      extractorJs: `() => {
        const articles = Array.from(document.querySelectorAll('article[data-testid="tweet"]'));
        const seen = new Set();
        const out = [];
        for (const art of articles) {
          const linkEl = art.querySelector('a[href*="/status/"]');
          const href = linkEl ? linkEl.href : '';
          if (!href || seen.has(href)) continue;
          const textEl = art.querySelector('[data-testid="tweetText"]');
          const userEl = art.querySelector('[data-testid="User-Name"]');
          const text = (textEl ? textEl.innerText : '').trim();
          if (!text) continue;
          seen.add(href);
          const idMatch = href.match(/status\\/(\\d+)/);
          out.push({
            id: idMatch ? idMatch[1] : href,
            platform: 'x',
            title: text.slice(0, 180),
            author: userEl ? userEl.innerText.split('\\n')[0].trim() : '',
            url: href,
            excerpt: text,
            fetched_at: new Date().toISOString()
          });
          if (out.length >= ${lim}) break;
        }
        return out;
      }`,
    };
  }

  if (platform === "zhihu") {
    const targetUrl =
      action === "question" && /^https?:\/\//i.test(targetArg)
        ? targetArg
        : action === "hot"
          ? "https://www.zhihu.com/hot"
          : `https://www.zhihu.com/search?type=content&q=${q}`;
    return {
      platform,
      action,
      targetUrl,
      waitMs: 3500,
      loginWallPattern: /\/signin|登录知乎/i,
      cloudPlatformAlias: "zhihu",
      cloudActionAlias: action === "hot" ? "hot" : "search",
      extractorJs: `() => {
        const items = Array.from(document.querySelectorAll('.SearchResult-Card, .HotItem, .ContentItem'));
        const seen = new Set();
        const out = [];
        for (const el of items) {
          const a = el.querySelector('a[href*="/question/"], a[href*="zhuanlan.zhihu.com/p/"]');
          const href = a ? a.href : '';
          if (!href || seen.has(href)) continue;
          const title = (a.innerText || el.querySelector('h2')?.innerText || '').trim().slice(0, 160);
          if (!title) continue;
          const excerptEl = el.querySelector('.RichText, .HotItem-excerpt');
          seen.add(href);
          out.push({
            id: href,
            platform: 'zhihu',
            title,
            url: href,
            excerpt: excerptEl ? excerptEl.innerText.trim().slice(0, 240) : '',
            fetched_at: new Date().toISOString()
          });
          if (out.length >= ${lim}) break;
        }
        return out;
      }`,
    };
  }

  if (platform === "reddit") {
    const sub = targetArg.replace(/^r\//i, "");
    const targetUrl =
      action === "post" && /^https?:\/\//i.test(targetArg)
        ? targetArg
        : action === "subreddit"
          ? `https://www.reddit.com/r/${encodeURIComponent(sub)}/`
          : `https://www.reddit.com/search/?q=${q}`;
    return {
      platform,
      action,
      targetUrl,
      waitMs: 3500,
      loginWallPattern: /whoa there, pardner|blocked by network security/i,
      cloudPlatformAlias: "reddit",
      cloudActionAlias: action === "subreddit" ? "subreddit_posts" : "search",
      extractorJs: `() => {
        const posts = Array.from(document.querySelectorAll('shreddit-post, [data-testid="post-container"], a[href*="/comments/"]'));
        const seen = new Set();
        const out = [];
        for (const el of posts) {
          const a = el.tagName === 'A' ? el : el.querySelector('a[href*="/comments/"]');
          const href = a ? a.href : '';
          if (!href || seen.has(href)) continue;
          const title = (el.getAttribute('post-title') || (a ? a.innerText : '') || '').trim().slice(0, 180);
          if (!title || title.length < 3) continue;
          seen.add(href);
          const idMatch = href.match(/comments\\/([a-z0-9]+)/i);
          out.push({
            id: idMatch ? idMatch[1] : href,
            platform: 'reddit',
            title,
            author: el.getAttribute('author') || '',
            url: href,
            metrics: el.getAttribute('score') ? { score: Number(el.getAttribute('score')) } : {},
            fetched_at: new Date().toISOString()
          });
          if (out.length >= ${lim}) break;
        }
        return out;
      }`,
    };
  }

  return null;
}
