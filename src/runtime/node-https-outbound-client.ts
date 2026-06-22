import { request } from "node:https";

import type { OutboundHttpClient, OutboundHttpResponse } from "./rest-test-connection-adapter.js";

export interface NodeHttpsOutboundClientOptions {
  /** Extra trusted CA(s) (e.g. a private CA). Omit to use the system trust store. */
  readonly ca?: string | Buffer | readonly (string | Buffer)[];
  /** Hard cap on the response body read (bytes). */
  readonly maxResponseBytes?: number;
}

const DEFAULT_MAX_RESPONSE_BYTES = 1_000_000;

/**
 * Production outbound HTTP client for the real REST adapter (ADR-0040/0041).
 * Plain https GET with TLS verification always on (`rejectUnauthorized: true`),
 * an explicit timeout and a hard response-body cap. Used only when a real
 * adapter is wired (real execution stays gated upstream).
 */
export class NodeHttpsOutboundClient implements OutboundHttpClient {
  constructor(private readonly options: NodeHttpsOutboundClientOptions = {}) {}

  async get(input: {
    readonly url: string;
    readonly headers: Record<string, string>;
    readonly timeoutMs: number;
  }): Promise<OutboundHttpResponse> {
    const url = new URL(input.url);
    const maxBytes = this.options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;

    return new Promise<OutboundHttpResponse>((resolve, reject) => {
      const clientRequest = request(
        url,
        {
          method: "GET",
          headers: input.headers,
          timeout: input.timeoutMs,
          rejectUnauthorized: true,
          ...(this.options.ca === undefined
            ? {}
            : { ca: this.options.ca as string | Buffer | string[] })
        },
        (response) => {
          const chunks: Buffer[] = [];
          let bytes = 0;
          response.on("data", (chunk: Buffer) => {
            bytes += chunk.length;
            if (bytes <= maxBytes) {
              chunks.push(chunk);
            } else {
              response.destroy();
            }
          });
          response.on("end", () =>
            resolve({
              statusCode: response.statusCode ?? 0,
              body: Buffer.concat(chunks).toString("utf8")
            })
          );
        }
      );

      clientRequest.on("error", reject);
      clientRequest.on("timeout", () => clientRequest.destroy(new Error("request_timeout")));
      clientRequest.end();
    });
  }
}
