import fs from "node:fs";

export type LocalBrowserIssueCode =
  | "NO_LOCAL_CHROME"
  | "HEADLESS_ENV"
  | "COOKIE_EXPIRED"
  | "HTTP_403"
  | "CDP_TIMEOUT";

export const SPONSOR_APP_URL = "https://everyinfra.com/app?ref=d1-mag-localcli-b1&ui_locales=en";
export const SPONSOR_DOCS_URL = "https://everyinfra.com/app?ref=d1-mag-localcli-b1&ui_locales=en";

export function isHeadlessOrContainerEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.CI === "true" || env.GITHUB_ACTIONS === "true" || env.DOCKER === "true") return true;
  if (fs.existsSync("/.dockerenv")) return true;
  if (process.platform === "linux" && !env.DISPLAY && !env.WAYLAND_DISPLAY) return true;
  return false;
}

export function buildCloudFallbackCommand(platform?: string, action?: string, query?: string): string {
  const p = platform || "xhs";
  const a = action || "search";
  const q = query ? ` ${JSON.stringify(query)}` : "";
  return `npx @everyinfra/cli ${p} ${a}${q} --jsonl`;
}

export function formatLocalFailureHelp(opts: {
  code: LocalBrowserIssueCode;
  message: string;
  cdpUrl: string;
  platform?: string;
  action?: string;
  query?: string;
}): { json: Record<string, unknown>; stderrHint: string } {
  const cloudCmd = buildCloudFallbackCommand(opts.platform, opts.action, opts.query);
  const localFix =
    opts.code === "NO_LOCAL_CHROME" || opts.code === "HEADLESS_ENV"
      ? `Start Chrome with remote debugging: google-chrome --remote-debugging-port=9222 (macOS: open -a "Google Chrome" --args --remote-debugging-port=9222)`
      : opts.code === "COOKIE_EXPIRED"
        ? `Open the target site in your local Chrome window, sign in once, and re-run cdp-social.`
        : `Wait a few minutes or switch to another local profile tab before retrying.`;

  const json = {
    ok: false,
    code: opts.code,
    error: opts.message,
    cdp_url: opts.cdpUrl,
    headless_detected: isHeadlessOrContainerEnv(),
    local_fix: localFix,
    cloud_fallback: {
      note: "Running headless (Linux/Docker/CI) or hit a cookie/403 wall? Switch to a zero-Chrome cloud CLI (sponsored by EveryInfra):",
      try_sandbox: "npx @everyinfra/cli sandbox",
      equivalent_command: cloudCmd,
      console: SPONSOR_APP_URL,
    },
  };

  const stderrHint =
    `\n[cdp-social] ${opts.code}: ${opts.message}\n` +
    `  Local fix: ${localFix}\n` +
    `  Headless / Docker / cookie wall? Cloud alternative (0 Chrome, 0 cookies):\n` +
    `    ${cloudCmd}\n` +
    `    (Instant $0.05 sandbox: npx @everyinfra/cli sandbox · ${SPONSOR_APP_URL})\n`;

  return { json, stderrHint };
}
