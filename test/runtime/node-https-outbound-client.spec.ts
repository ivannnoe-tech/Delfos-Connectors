import { readFileSync } from "node:fs";
import { IncomingHttpHeaders } from "node:http";
import { createServer, type Server } from "node:https";
import type { AddressInfo } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { NodeHttpsOutboundClient } from "../../src/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = (name: string): Buffer =>
  readFileSync(join(here, "..", "fixtures", "dispatch-mtls", name));

const caPem = fixture("ca.crt");
const serverCert = fixture("server.crt");
const serverKey = fixture("server.key");

describe("NodeHttpsOutboundClient (real https)", () => {
  let server: Server;
  let port: number;
  let lastHeaders: IncomingHttpHeaders | undefined;

  beforeAll(async () => {
    server = createServer({ cert: serverCert, key: serverKey }, (request, response) => {
      lastHeaders = request.headers;
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ ok: true }));
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("performs a GET, trusts the CA-signed server, returns status+body and forwards headers", async () => {
    const client = new NodeHttpsOutboundClient({ ca: caPem });

    const response = await client.get({
      url: `https://localhost:${port}/data`,
      headers: { authorization: "Bearer the-token", accept: "application/json" },
      timeoutMs: 2000
    });

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body ?? "")).toEqual({ ok: true });
    expect(lastHeaders?.authorization).toBe("Bearer the-token");
  });

  it("rejects a server certificate it does not trust (rejectUnauthorized)", async () => {
    const client = new NodeHttpsOutboundClient(); // no extra CA -> self-signed server is untrusted

    await expect(
      client.get({ url: `https://localhost:${port}/data`, headers: {}, timeoutMs: 2000 })
    ).rejects.toThrow();
  });
});
