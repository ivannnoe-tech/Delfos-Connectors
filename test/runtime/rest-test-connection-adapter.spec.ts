import { describe, expect, it, vi } from "vitest";

import { RestTestConnectionAdapter } from "../../src/index.js";

function command(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    executionRequestId: "exec_1",
    tenantId: "tenant_1",
    capability: "test_connection",
    mode: "execute",
    requestedAt: "2026-05-03T12:00:00.000Z",
    requestId: "req_1",
    correlationId: "corr_1",
    sourceType: "rest_api",
    connectionId: "conn_1",
    credentialRef: "cred_1",
    safeParameters: { baseUrl: "https://api.customer.example/health" },
    metadata: {},
    ...overrides
  };
}

describe("RestTestConnectionAdapter", () => {
  it("performs a real https GET with bearer auth and returns completed on 2xx, never leaking the secret", async () => {
    const requests: { url: string; headers: Record<string, string> }[] = [];
    const adapter = new RestTestConnectionAdapter({
      get: async (input) => {
        requests.push({ url: input.url, headers: input.headers });
        return { statusCode: 200 };
      }
    });

    const result = await adapter.execute(command(), "super-secret-token");

    expect(result.status).toBe("completed");
    expect(requests[0]?.url).toBe("https://api.customer.example/health");
    expect(requests[0]?.headers.authorization).toBe("Bearer super-secret-token");
    expect(result.safeMetadata.realExecutionStarted).toBe(true);
    expect(JSON.stringify(result)).not.toContain("super-secret-token");
  });

  it("returns failed on a 4xx/5xx without leaking response detail", async () => {
    const adapter = new RestTestConnectionAdapter({ get: async () => ({ statusCode: 503 }) });

    const result = await adapter.execute(command(), "token");

    expect(result.status).toBe("failed");
    expect(result.safeMetadata.statusCode).toBe(503);
  });

  it("blocks an unsafe (SSRF) target without making any request", async () => {
    const get = vi.fn();
    const adapter = new RestTestConnectionAdapter({ get });

    const result = await adapter.execute(
      command({ safeParameters: { baseUrl: "https://169.254.169.254/latest/meta-data" } }),
      "token"
    );

    expect(result.status).toBe("blocked");
    expect(result.error?.category).toBe("security");
    expect(get).not.toHaveBeenCalled();
  });

  it("blocks when the base URL is missing", async () => {
    const get = vi.fn();
    const adapter = new RestTestConnectionAdapter({ get });

    const result = await adapter.execute(command({ safeParameters: {} }), "token");

    expect(result.status).toBe("blocked");
    expect(get).not.toHaveBeenCalled();
  });

  it("returns a sanitized failed result when the http client throws", async () => {
    const adapter = new RestTestConnectionAdapter({
      get: async () => {
        throw new Error("ECONNREFUSED leaking-internal-detail");
      }
    });

    const result = await adapter.execute(command(), "token");

    expect(result.status).toBe("failed");
    expect(JSON.stringify(result)).not.toContain("leaking-internal-detail");
  });

  it("returns not_supported for a capability other than test_connection", async () => {
    const get = vi.fn();
    const adapter = new RestTestConnectionAdapter({ get });

    const result = await adapter.execute(command({ capability: "preview_dataset" }), "token");

    expect(result.status).toBe("not_supported");
    expect(get).not.toHaveBeenCalled();
  });
});
