import { describe, expect, it } from "vitest";

import { handleDispatchRequest } from "../../src/index.js";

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

describe("handleDispatchRequest", () => {
  it("returns 200 + not_supported for an execute-mode command (skeleton, no real execution)", () => {
    const response = handleDispatchRequest(body(baseCommand()));

    expect(response.statusCode).toBe(200);
    const result = JSON.parse(response.body);
    expect(result.status).toBe("not_supported");
    expect(result.tenantId).toBe("tenant_001");
    expect(result.safeMetadata.realExecutionStarted).toBe(false);
  });

  it("returns 200 + a safe demo result for a demo-mode command", () => {
    const response = handleDispatchRequest(
      body(baseCommand({ mode: "demo", capability: "preview_dataset" }))
    );

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body).status).toBe("completed_demo");
  });

  it("never lets the dispatched secret appear in the response", () => {
    const response = handleDispatchRequest(body(baseCommand(), "cred_must_not_leak_secret"));

    expect(response.statusCode).toBe(200);
    expect(response.body).not.toContain("cred_must_not_leak_secret");
  });

  it("blocks a command missing the mandatory tenantId boundary without executing", () => {
    const command = baseCommand();
    delete command.tenantId;

    const response = handleDispatchRequest(body(command));

    const result = JSON.parse(response.body);
    expect(["blocked", "not_supported"]).toContain(result.status);
    expect(result.safeMetadata.realExecutionStarted).toBe(false);
  });

  it("returns 400 with a safe error for an invalid JSON body", () => {
    const response = handleDispatchRequest("not-json");

    expect(response.statusCode).toBe(400);
    const parsed = JSON.parse(response.body);
    expect(parsed.error.code).toBeDefined();
    expect(parsed.error.category).toBeDefined();
  });

  it("returns 400 when the body is not a JSON object", () => {
    const response = handleDispatchRequest(JSON.stringify("a bare string"));

    expect(response.statusCode).toBe(400);
  });
});
