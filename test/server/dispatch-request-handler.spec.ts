import { describe, expect, it, vi } from "vitest";

import { type ConnectorAdapter, handleDispatchRequest } from "../../src/index.js";

function baseCommand(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    executionRequestId: "exec_req_001",
    tenantId: "tenant_001",
    capability: "execute_query_preview",
    mode: "execute",
    requestedAt: "2026-05-03T12:00:00.000Z",
    requestId: "req_001",
    correlationId: "corr_001",
    safeParameters: {},
    metadata: {},
    ...overrides
  };
}

function body(command: Record<string, unknown>, secret?: string): string {
  return JSON.stringify(secret === undefined ? { command } : { command, secret });
}

function okResult(): Record<string, unknown> {
  return {
    tenantId: "tenant_001",
    executionRequestId: "exec_req_001",
    status: "completed",
    capability: "test_connection",
    mode: "execute",
    requestId: "req_001",
    correlationId: "corr_001",
    startedAt: "2026-05-03T12:00:00.000Z",
    completedAt: "2026-05-03T12:00:00.000Z",
    durationMs: 0,
    safeMetadata: {},
    events: [],
    warnings: []
  };
}

describe("handleDispatchRequest", () => {
  it("returns 200 + not_supported for an execute-mode command (skeleton fake adapter)", async () => {
    const response = await handleDispatchRequest(body(baseCommand()));

    expect(response.statusCode).toBe(200);
    const result = JSON.parse(response.body);
    expect(result.status).toBe("not_supported");
    expect(result.tenantId).toBe("tenant_001");
    expect(result.safeMetadata.realExecutionStarted).toBe(false);
  });

  it("returns 200 + a safe demo result for a demo-mode command", async () => {
    const response = await handleDispatchRequest(
      body(baseCommand({ mode: "demo", capability: "preview_dataset" }))
    );

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body).status).toBe("completed_demo");
  });

  it("never lets the dispatched secret appear in the response", async () => {
    const response = await handleDispatchRequest(body(baseCommand(), "cred_must_not_leak_secret"));

    expect(response.statusCode).toBe(200);
    expect(response.body).not.toContain("cred_must_not_leak_secret");
  });

  it("blocks a command missing the mandatory tenantId boundary without executing", async () => {
    const command = baseCommand();
    delete command.tenantId;

    const response = await handleDispatchRequest(body(command));

    const result = JSON.parse(response.body);
    expect(["blocked", "not_supported"]).toContain(result.status);
    expect(result.safeMetadata.realExecutionStarted).toBe(false);
  });

  it("returns 400 with a safe error for an invalid JSON body", async () => {
    const response = await handleDispatchRequest("not-json");

    expect(response.statusCode).toBe(400);
    const parsed = JSON.parse(response.body);
    expect(parsed.error.code).toBeDefined();
    expect(parsed.error.category).toBeDefined();
  });

  it("returns 400 when the body is not a JSON object", async () => {
    const response = await handleDispatchRequest(JSON.stringify("a bare string"));

    expect(response.statusCode).toBe(400);
  });

  it("forwards the command and secret to the injected adapter", async () => {
    let captured: { command: unknown; secret: string | undefined } | undefined;
    const execute = vi.fn(async (command: unknown, secret?: string) => {
      captured = { command, secret };
      return okResult();
    });
    const adapter = { execute } as unknown as ConnectorAdapter;

    const response = await handleDispatchRequest(body(baseCommand(), "the-secret"), adapter);

    expect(response.statusCode).toBe(200);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(captured?.command).toMatchObject({ tenantId: "tenant_001" });
    expect(captured?.secret).toBe("the-secret");
  });

  it("returns a safe 500 when the adapter throws", async () => {
    const adapter = {
      execute: () => {
        throw new Error("boom-internal-detail");
      }
    } as unknown as ConnectorAdapter;

    const response = await handleDispatchRequest(body(baseCommand()), adapter);

    expect(response.statusCode).toBe(500);
    expect(response.body).not.toContain("boom-internal-detail");
    expect(JSON.parse(response.body).error.code).toBeDefined();
  });
});
