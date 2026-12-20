export { buildAdapterPlan, listSupportedPlatforms, normalizePlatform } from "./adapters.js";
export type { SiteAdapterPlan, SocialRecord } from "./adapters.js";
export { DedupCache, computeItemKey } from "./cache.js";
export { CdpClient, CdpError } from "./cdp.js";
export {
  SPONSOR_APP_URL,
  SPONSOR_DOCS_URL,
  buildCloudFallbackCommand,
  formatLocalFailureHelp,
  isHeadlessOrContainerEnv,
} from "./fallback.js";
export { projectRecord, renderOutput } from "./format.js";
