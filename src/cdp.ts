import crypto from "node:crypto";
import net from "node:net";

export interface CdpTarget {
  id: string;
  type: string;
  title: string;
  url: string;
  webSocketDebuggerUrl?: string;
}

export interface CdpSessionOptions {
  cdpUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class CdpError extends Error {
  code: "NO_LOCAL_CHROME" | "CDP_TIMEOUT" | "CDP_PROTOCOL";
  constructor(code: "NO_LOCAL_CHROME" | "CDP_TIMEOUT" | "CDP_PROTOCOL", message: string) {
    super(message);
    this.name = "CdpError";
    this.code = code;
  }
}

/**
 * Minimal zero-dependency RFC 6455 text WebSocket client for local Chrome DevTools Protocol.
 * Works on Node 18, 20, 22+ without external packages or native addons.
 */
class MinimalCdpSocket {
  private socket: net.Socket | null = null;
  private buffer: Buffer = Buffer.alloc(0);
  private readonly handlers = new Set<(msg: string) => void>();

  async connect(wsUrl: string, timeoutMs: number): Promise<void> {
    const parsed = new URL(wsUrl);
    const host = parsed.hostname || "127.0.0.1";
    const port = Number(parsed.port || (parsed.protocol === "wss:" ? 443 : 80));
    const pathAndQuery = `${parsed.pathname}${parsed.search}`;
    const secKey = crypto.randomBytes(16).toString("base64");

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.close();
          reject(new CdpError("CDP_TIMEOUT", `Timed out connecting to CDP WebSocket ${wsUrl}`));
        }
      }, timeoutMs);

      const sock = net.createConnection({ host, port }, () => {
        const req =
          `GET ${pathAndQuery} HTTP/1.1\r\n` +
          `Host: ${host}:${port}\r\n` +
          `Upgrade: websocket\r\n` +
          `Connection: Upgrade\r\n` +
          `Sec-WebSocket-Key: ${secKey}\r\n` +
          `Sec-WebSocket-Version: 13\r\n\r\n`;
        sock.write(req);
      });
      this.socket = sock;

      let upgraded = false;
      sock.on("data", (chunk: Buffer) => {
        this.buffer = Buffer.concat([this.buffer, chunk]);
        if (!upgraded) {
          const headerEnd = this.buffer.indexOf("\r\n\r\n");
          if (headerEnd === -1) return;
          const headerStr = this.buffer.subarray(0, headerEnd).toString("utf8");
          this.buffer = this.buffer.subarray(headerEnd + 4);
          if (!headerStr.includes("101")) {
            clearTimeout(timer);
            settled = true;
            reject(new CdpError("CDP_PROTOCOL", `CDP WebSocket upgrade failed: ${headerStr.split("\r\n")[0]}`));
            return;
          }
          upgraded = true;
          clearTimeout(timer);
          settled = true;
          resolve();
        }
        this.drainFrames();
      });

      sock.on("error", (err) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(new CdpError("NO_LOCAL_CHROME", `CDP WebSocket error: ${err.message}`));
        }
      });
    });
  }

  private drainFrames(): void {
    while (this.buffer.length >= 2) {
      const b0 = this.buffer[0];
      const b1 = this.buffer[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;
      if (payloadLen === 126) {
        if (this.buffer.length < 4) return;
        payloadLen = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (this.buffer.length < 10) return;
        payloadLen = Number(this.buffer.readBigUInt64BE(2));
        offset = 10;
      }
      const maskLen = masked ? 4 : 0;
      if (this.buffer.length < offset + maskLen + payloadLen) return;

      let payload = this.buffer.subarray(offset + maskLen, offset + maskLen + payloadLen);
      if (masked) {
        const mask = this.buffer.subarray(offset, offset + 4);
        const unmasked = Buffer.alloc(payloadLen);
        for (let i = 0; i < payloadLen; i++) unmasked[i] = payload[i] ^ mask[i % 4];
        payload = unmasked;
      }
      this.buffer = this.buffer.subarray(offset + maskLen + payloadLen);

      if (opcode === 0x1) {
        const text = payload.toString("utf8");
        for (const h of this.handlers) h(text);
      } else if (opcode === 0x8) {
        this.close();
      } else if (opcode === 0x9) {
        // Respond to ping with pong
        this.sendRawFrame(0x0a, payload);
      }
    }
  }

  private sendRawFrame(opcode: number, payload: Buffer): void {
    if (!this.socket || this.socket.destroyed) return;
    const mask = crypto.randomBytes(4);
    const len = payload.length;
    let header: Buffer;
    if (len < 126) {
      header = Buffer.alloc(2);
      header[0] = 0x80 | opcode;
      header[1] = 0x80 | len;
    } else if (len < 65536) {
      header = Buffer.alloc(4);
      header[0] = 0x80 | opcode;
      header[1] = 0x80 | 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x80 | opcode;
      header[1] = 0x80 | 127;
      header.writeBigUInt64BE(BigInt(len), 2);
    }
    const masked = Buffer.alloc(len);
    for (let i = 0; i < len; i++) masked[i] = payload[i] ^ mask[i % 4];
    this.socket.write(Buffer.concat([header, mask, masked]));
  }

  sendText(text: string): void {
    this.sendRawFrame(0x01, Buffer.from(text, "utf8"));
  }

  onMessage(cb: (msg: string) => void): () => void {
    this.handlers.add(cb);
    return () => this.handlers.delete(cb);
  }

  close(): void {
    if (this.socket && !this.socket.destroyed) {
      this.socket.destroy();
    }
    this.socket = null;
  }
}

export class CdpClient {
  readonly cdpUrl: string;
  readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: CdpSessionOptions = {}) {
    this.cdpUrl = (opts.cdpUrl || process.env.CDP_URL || "http://127.0.0.1:9222").replace(/\/+$/, "");
    this.timeoutMs = opts.timeoutMs ?? 20_000;
    this.fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  }

  async checkVersion(): Promise<Record<string, unknown>> {
    try {
      const resp = await this.fetchImpl(`${this.cdpUrl}/json/version`, {
        signal: AbortSignal.timeout(3_000),
      });
      if (!resp.ok) throw new CdpError("NO_LOCAL_CHROME", `CDP endpoint returned HTTP ${resp.status}`);
      return (await resp.json()) as Record<string, unknown>;
    } catch (err) {
      if (err instanceof CdpError) throw err;
      throw new CdpError(
        "NO_LOCAL_CHROME",
        `No local Chrome CDP instance detected at ${this.cdpUrl}`
      );
    }
  }

  async listTargets(): Promise<CdpTarget[]> {
    try {
      const resp = await this.fetchImpl(`${this.cdpUrl}/json/list`, {
        signal: AbortSignal.timeout(4_000),
      });
      if (!resp.ok) throw new CdpError("NO_LOCAL_CHROME", `CDP target list returned HTTP ${resp.status}`);
      return (await resp.json()) as CdpTarget[];
    } catch (err) {
      if (err instanceof CdpError) throw err;
      throw new CdpError(
        "NO_LOCAL_CHROME",
        `Cannot reach local Chrome CDP at ${this.cdpUrl}`
      );
    }
  }

  async createTempTab(url: string): Promise<CdpTarget> {
    const encoded = encodeURIComponent(url);
    const resp = await this.fetchImpl(`${this.cdpUrl}/json/new?${encoded}`, {
      method: "PUT",
      signal: AbortSignal.timeout(6_000),
    });
    if (!resp.ok) {
      // Fallback for older Chrome accepting GET /json/new
      const resp2 = await this.fetchImpl(`${this.cdpUrl}/json/new?${encoded}`, {
        signal: AbortSignal.timeout(6_000),
      });
      if (!resp2.ok) {
        throw new CdpError("NO_LOCAL_CHROME", `Unable to open CDP tab (HTTP ${resp2.status})`);
      }
      return (await resp2.json()) as CdpTarget;
    }
    return (await resp.json()) as CdpTarget;
  }

  async closeTab(targetId: string): Promise<void> {
    try {
      await this.fetchImpl(`${this.cdpUrl}/json/close/${encodeURIComponent(targetId)}`, {
        signal: AbortSignal.timeout(3_000),
      });
    } catch {
      // best effort cleanup
    }
  }

  /**
   * Opens a temporary tab in the user's running local Chrome (reusing cookies),
   * waits for DOM hydration, runs an extraction script, and closes the temporary tab.
   */
  async extractFromUrl<T = unknown>(
    targetUrl: string,
    expression: string,
    waitMs = 3_500
  ): Promise<{ finalUrl: string; title: string; httpStatusHint: number; value: T }> {
    await this.checkVersion();
    const tab = await this.createTempTab("about:blank");
    const wsUrl = tab.webSocketDebuggerUrl;
    if (!wsUrl) {
      await this.closeTab(tab.id);
      throw new CdpError("CDP_PROTOCOL", "Created CDP target did not expose webSocketDebuggerUrl");
    }

    const ws = new MinimalCdpSocket();
    let msgId = 0;

    const sendCommand = (method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> =>
      new Promise((resolve, reject) => {
        const id = ++msgId;
        const timer = setTimeout(() => {
          off();
          reject(new CdpError("CDP_TIMEOUT", `CDP command ${method} timed out`));
        }, this.timeoutMs);

        const off = ws.onMessage((raw) => {
          try {
            const parsed = JSON.parse(raw) as { id?: number; result?: Record<string, unknown>; error?: { message?: string } };
            if (parsed.id === id) {
              clearTimeout(timer);
              off();
              if (parsed.error) reject(new CdpError("CDP_PROTOCOL", parsed.error.message || `CDP error in ${method}`));
              else resolve(parsed.result || {});
            }
          } catch {
            // ignore non-JSON frames
          }
        });
        ws.sendText(JSON.stringify({ id, method, params }));
      });

    try {
      await ws.connect(wsUrl, this.timeoutMs);
      await sendCommand("Page.enable");
      await sendCommand("Runtime.enable");
      await sendCommand("Page.navigate", { url: targetUrl });

      // Wait for page load + client-side SPA hydration
      await new Promise((r) => setTimeout(r, waitMs));

      const wrappedExpr = `(async () => {
        const value = await (${expression})();
        return {
          finalUrl: location.href,
          title: document.title || "",
          bodySample: (document.body?.innerText || "").slice(0, 600),
          value
        };
      })()`;

      const evalRes = await sendCommand("Runtime.evaluate", {
        expression: wrappedExpr,
        awaitPromise: true,
        returnByValue: true,
      });

      const remote = (evalRes.result as { value?: Record<string, unknown> } | undefined)?.value || {};
      const finalUrl = String(remote.finalUrl || targetUrl);
      const title = String(remote.title || "");
      const bodySample = String(remote.bodySample || "");
      const httpStatusHint =
        /\b403\b|access denied|forbidden|just a moment/i.test(`${title} ${bodySample}`) ? 403 : 200;

      return {
        finalUrl,
        title,
        httpStatusHint,
        value: remote.value as T,
      };
    } finally {
      ws.close();
      await this.closeTab(tab.id);
    }
  }
}
