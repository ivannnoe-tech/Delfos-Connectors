import { readFileSync } from "node:fs";
import { request as httpsRequest, type Server } from "node:https";
import type { AddressInfo } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createDispatchServer } from "../../src/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = (name: string): Buffer =>
  readFileSync(join(here, "..", "fixtures", "dispatch-mtls", name));

const caPem = fixture("ca.crt");
const serverCert = fixture("server.crt");
const serverKey = fixture("server.key");
const clientCert = fixture("client.crt");
const clientKey = fixture("client.key");

interface ClientResponse {
  readonly statusCode: number;
  readonly body: string;
}

function post(input: {
  readonly port: number;
  readonly body: string;
  readonly withClientCert: boolean;
  readonly method?: string;
  readonly path?: string;
}): Promise<ClientResponse> {
  return new Promise<ClientResponse>((resolve, reject) => {
    const request = httpsRequest(
      {
        host: "localhost",
        port: input.port,
        path: input.path ?? "/dispatch",
        method: input.method ?? "POST",
        ca: caPem,
        headers: { "content-type": "application/json" },
        ...(input.withClientCert ? { cert: clientCert, key: clientKey } : {})
      },
      (response) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("end", () =>
          resolve({
            statusCode: response.statusCode ?? 0,
            body: Buffer.concat(chunks).toString("utf8")
          })
        );
      }
    );
    request.on("error", reject);
    request.write(input.body);
    request.end();
  });
}

function command(): Record<string, unknown> {
  return {
    executionRequestId: "exec_req_001",
    tenantId: "tenant_001",
    capability: "execute_query_preview",
    mode: "execute",
    requestedAt: "2026-05-03T12:00:00.000Z",
    requestId: "req_001",
    correlationId: "corr_001",
    safeParameters: {},
    metadata: {}
  };
}

describe("createDispatchServer (real mTLS)", () => {
  let server: Server;
  let port: number;

  beforeAll(async () => {
    server = createDispatchServer({ cert: serverCert, key: serverKey, ca: caPem });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("accepts a mutual-TLS POST and returns the connector result without leaking the secret", async () => {
    const response = await post({
      port,
      body: JSON.stringify({ command: command(), secret: "cred_must_not_leak" }),
      withClientCert: true
    });

    expect(response.statusCode).toBe(200);
    const result = JSON.parse(response.body);
    expect(result.status).toBe("not_supported");
    expect(response.body).not.toContain("cred_must_not_leak");
  });

  it("returns 404 for a non-dispatch route even over a valid mTLS connection", async () => {
    const response = await post({
      port,
      body: "",
      withClientCert: true,
      method: "GET",
      path: "/health"
    });

    expect(response.statusCode).toBe(404);
  });

  it("rejects a client that presents no certificate", async () => {
    await expect(post({ port, body: "{}", withClientCert: false })).rejects.toThrow();
  });
});
