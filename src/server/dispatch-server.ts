import { createServer, type Server, type ServerOptions } from "node:https";

import { type ConnectorAdapter, handleDispatchRequest } from "./dispatch-request-handler.js";

export interface DispatchServerOptions {
  readonly cert: ServerOptions["cert"];
  readonly key: ServerOptions["key"];
  readonly ca: ServerOptions["ca"];
  /** Connector adapter to delegate to. Defaults to the fake adapter (real execution OFF). */
  readonly adapter?: ConnectorAdapter;
}

const DISPATCH_PATH = "/dispatch";

/**
 * Creates the connector dispatch receiver as a mutual-TLS HTTP server
 * (ADR-0039). It only builds the server — it does not `listen()` on its own, so
 * the library stays a non-running skeleton until a deploy/test explicitly starts
 * it. mTLS is enforced (`requestCert` + `rejectUnauthorized`); `POST /dispatch`
 * is handled by {@link handleDispatchRequest}. No real source execution happens
 * (the fake adapter returns `not_supported` for execute/export).
 */
export function createDispatchServer(options: DispatchServerOptions): Server {
  return createServer(
    {
      cert: options.cert,
      key: options.key,
      ca: options.ca,
      requestCert: true,
      rejectUnauthorized: true
    },
    (request, response) => {
      if (request.method !== "POST" || !(request.url ?? "").startsWith(DISPATCH_PATH)) {
        response.writeHead(404, { "content-type": "application/json" });
        response.end(JSON.stringify({ error: { code: "NOT_FOUND" } }));
        return;
      }

      const chunks: Buffer[] = [];
      request.on("data", (chunk: Buffer) => chunks.push(chunk));
      request.on("end", () => {
        void handleDispatchRequest(Buffer.concat(chunks).toString("utf8"), options.adapter).then(
          (result) => {
            response.writeHead(result.statusCode, { "content-type": "application/json" });
            response.end(result.body);
          }
        );
      });
    }
  );
}
