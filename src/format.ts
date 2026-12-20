export type OutputFormat = "json" | "jsonl" | "md";

export interface FormatOpts {
  format: OutputFormat;
  fields?: string[];
  compact?: boolean;
}

function getByPath(obj: Record<string, unknown>, dotPath: string): unknown {
  let cur: unknown = obj;
  for (const part of dotPath.split(".")) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

export function projectRecord(rec: Record<string, unknown>, fields?: string[]): Record<string, unknown> {
  if (!fields || fields.length === 0) return rec;
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const val = getByPath(rec, f);
    if (val !== undefined) out[f] = val;
  }
  return out;
}

export function renderOutput(
  meta: Record<string, unknown>,
  items: Record<string, unknown>[],
  opts: FormatOpts
): string {
  const projected = items.map((it) => projectRecord(it, opts.fields));

  if (opts.format === "jsonl") {
    return projected.map((it) => JSON.stringify(it)).join("\n");
  }

  if (opts.format === "md") {
    const title = `${String(meta.platform || "feed")} · ${String(meta.action || "results")}`;
    const lines: string[] = [`## ${title} (${projected.length} items)`, ""];
    for (let i = 0; i < projected.length; i++) {
      const it = projected[i];
      const t = String(it.title || it.id || `Item ${i + 1}`).replace(/[\r\n]+/g, " ");
      const url = typeof it.url === "string" && it.url ? it.url : "";
      const author = typeof it.author === "string" && it.author ? ` — *${it.author}*` : "";
      lines.push(url ? `${i + 1}. [${t}](${url})${author}` : `${i + 1}. ${t}${author}`);
    }
    return lines.join("\n");
  }

  return JSON.stringify(
    {
      ok: true,
      ...meta,
      count: projected.length,
      items: projected,
    },
    null,
    opts.compact ? 0 : 2
  );
}
