import { afterEach, describe, expect, it, vi } from "vitest";
import { FakeConnectorAdapter, findForbiddenFields } from "../../src/index.js";

function baseCommand(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    executionRequestId: "exec_req_demo_001",
    tenantId: "tenant_demo_001",
    capability: "preview_dataset",
    mode: "demo",
    requestedAt: "2026-05-03T12:00:00.000Z",
    requestId: "req_demo_001",
    correlationId: "corr_demo_001",
    connectionId: "conn_demo_001",
    credentialRef: "cred_demo_001",
    sourceType: "demo_source",
    safeParameters: {
      logicalPeriod: "last_7_days"
    },
    metadata: {
      domain: "sales"
    },
    timeoutMs: 5000,
    maxRows: 100,
    previewLimit: 2,
    ...overrides
  };
}

describe("FakeConnectorAdapter", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("does not access network, database or files during fake execution", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const adapter = new FakeConnectorAdapter();

    const result = adapter.execute(baseCommand());

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result.safeMetadata.realExecutionStarted).toBe(false);
    expect(result.safeMetadata.fakeAdapter).toBe(true);
  });

  it("preserves tenantId and executionRequestId in the result", () => {
    const adapter = new FakeConnectorAdapter();

    const result = adapter.execute(baseCommand());

    expect(result.tenantId).toBe("tenant_demo_001");
    expect(result.executionRequestId).toBe("exec_req_demo_001");
  });

  it("does not mix tenantId between different commands", () => {
    const adapter = new FakeConnectorAdapter();

    const first = adapter.execute(baseCommand({ tenantId: "tenant_demo_001" }));
    const second = adapter.execute(
      baseCommand({
        tenantId: "tenant_demo_002",
        executionRequestId: "exec_req_demo_002",
        requestId: "req_demo_002",
        correlationId: "corr_demo_002"
      })
    );

    expect(first.tenantId).toBe("tenant_demo_001");
    expect(first.executionRequestId).toBe("exec_req_demo_001");
    expect(second.tenantId).toBe("tenant_demo_002");
    expect(second.executionRequestId).toBe("exec_req_demo_002");
  });

  it("returns not_supported or a safe envelope for unknown capability", () => {
    const adapter = new FakeConnectorAdapter();

    const result = adapter.execute(baseCommand({ capability: "unknown_capability" }));

    expect(["not_supported", "blocked"]).toContain(result.status);
    expect(result.error?.safeMessage).not.toContain("unknown_capability");
  });

  it("does not execute execute or export modes", () => {
    const adapter = new FakeConnectorAdapter();

    const executeResult = adapter.execute(baseCommand({ mode: "execute" }));
    const exportResult = adapter.execute(baseCommand({ mode: "export" }));

    expect(executeResult.status).toBe("not_supported");
    expect(exportResult.status).toBe("not_supported");
    expect(executeResult.safeMetadata.realExecutionStarted).toBe(false);
    expect(exportResult.safeMetadata.realExecutionStarted).toBe(false);
  });

  it("returns a safe dry_run result without real execution", () => {
    const adapter = new FakeConnectorAdapter();

    const result = adapter.execute(baseCommand({ mode: "dry_run" }));

    expect(result.status).toBe("completed");
    expect(result.mode).toBe("dry_run");
    expect(result.tenantId).toBe("tenant_demo_001");
    expect(result.safeMetadata.realExecutionStarted).toBe(false);
    expect(findForbiddenFields(result)).toEqual([]);
  });

  it("returns a safe preview result without real execution", () => {
    const adapter = new FakeConnectorAdapter();

    const result = adapter.execute(baseCommand({ mode: "preview" }));

    expect(result.status).toBe("completed");
    expect(result.mode).toBe("preview");
    expect(result.tenantId).toBe("tenant_demo_001");
    expect(result.dataPreview?.masked).toBe(true);
    expect(result.safeMetadata.realExecutionStarted).toBe(false);
    expect(findForbiddenFields(result)).toEqual([]);
  });

  it("returns completed_demo for demo mode when supported", () => {
    const adapter = new FakeConnectorAdapter();

    const result = adapter.execute(baseCommand());

    expect(result.status).toBe("completed_demo");
    expect(result.events.map((event) => event.status)).toContain("completed_demo");
    expect(result.dataPreview?.rows).toEqual([
      { period: "demo_period_001", demo_count: 10 },
      { period: "demo_period_002", demo_count: 20 }
    ]);
  });

  it("returns blocked when validation fails", () => {
    const adapter = new FakeConnectorAdapter();

    const result = adapter.execute(
      baseCommand({ connectionId: "Server=demo;Password=not_allowed" })
    );

    expect(result.status).toBe("blocked");
    expect(result.safeMetadata.realExecutionStarted).toBe(false);
  });

  it("returns deterministic output for the same invalid command", () => {
    const adapter = new FakeConnectorAdapter();
    const command = baseCommand({
      requestedAt: "not-a-date",
      connectionId: "conn_demo_001"
    });

    const first = adapter.execute(command);
    const second = adapter.execute(command);

    expect(first).toEqual(second);
    expect(first.status).toBe("blocked");
    expect(first.error?.occurredAt).toBe("2026-05-03T12:00:00.000Z");
  });

  it("does not include forbidden fields in fake adapter result", () => {
    const adapter = new FakeConnectorAdapter();

    const result = adapter.execute(
      baseCommand({
        metadata: {
          password: "not_allowed",
          safe: true
        }
      })
    );

    expect(findForbiddenFields(result)).toEqual([]);
    expect(JSON.stringify(result)).not.toContain("not_allowed");
  });
});
