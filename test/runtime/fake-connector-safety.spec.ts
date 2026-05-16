import { describe, expect, it } from "vitest";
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
    safeParameters: { logicalPeriod: "last_7_days" },
    metadata: { domain: "sales" },
    ...overrides
  };
}

describe("FakeConnectorAdapter — execute/export remain not_supported", () => {
  it("returns not_supported for execute mode without starting real execution", () => {
    const result = new FakeConnectorAdapter().execute(baseCommand({ mode: "execute" }));

    expect(result.status).toBe("not_supported");
    expect(result.error?.category).toBe("not_supported");
    expect(result.error?.code).toBe("CONNECTOR_MODE_NOT_SUPPORTED_IN_SKELETON");
    expect(result.safeMetadata.realExecutionStarted).toBe(false);
    expect(result.warnings).toContain("real_execute_export_out_of_scope");
  });

  it("returns not_supported for export mode without starting real execution", () => {
    const result = new FakeConnectorAdapter().execute(baseCommand({ mode: "export" }));

    expect(result.status).toBe("not_supported");
    expect(result.error?.category).toBe("not_supported");
    expect(result.safeMetadata.realExecutionStarted).toBe(false);
    expect(result.dataPreview).toBeUndefined();
  });

  it("never produces a dataPreview or schemaInspection for execute/export", () => {
    const adapter = new FakeConnectorAdapter();

    for (const mode of ["execute", "export"]) {
      const result = adapter.execute(baseCommand({ mode, capability: "export_report" }));

      expect(result.dataPreview).toBeUndefined();
      expect(result.schemaInspection).toBeUndefined();
    }
  });
});

describe("FakeConnectorAdapter — events carry no secrets", () => {
  it("emits events that never contain a forbidden field or a raw secret value", () => {
    const result = new FakeConnectorAdapter().execute(
      baseCommand({
        metadata: {
          domain: "sales",
          password: "fake-token-123",
          nested: { apiKey: "fake-token-456" }
        }
      })
    );

    expect(findForbiddenFields(result.events)).toEqual([]);
    const serializedEvents = JSON.stringify(result.events);
    expect(serializedEvents).not.toContain("fake-token-123");
    expect(serializedEvents).not.toContain("fake-token-456");
  });

  it("keeps every event scoped to the same tenant boundary as the command", () => {
    const result = new FakeConnectorAdapter().execute(baseCommand());

    expect(result.events.length).toBeGreaterThan(0);
    for (const event of result.events) {
      expect(event.tenantId).toBe("tenant_demo_001");
      expect(event.executionRequestId).toBe("exec_req_demo_001");
      expect(event.correlationId).toBe("corr_demo_001");
    }
  });

  it("does not leak a suspicious credentialRef into a blocked event or error", () => {
    const result = new FakeConnectorAdapter().execute(
      baseCommand({ credentialRef: "Bearer fake-token-1234567890" })
    );

    expect(result.status).toBe("blocked");
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("fake-token-1234567890");
    expect(findForbiddenFields(result)).toEqual([]);
  });
});

describe("FakeConnectorAdapter — credentialRef is treated as a reference", () => {
  it("accepts an opaque credentialRef but never echoes it into safeMetadata or events", () => {
    const result = new FakeConnectorAdapter().execute(
      baseCommand({ credentialRef: "cred_demo_001" })
    );

    expect(result.status).toBe("completed_demo");
    // The opaque handle is allowed as input but is not part of the safe output surface.
    expect(result.safeMetadata).not.toHaveProperty("credentialRef");
    for (const event of result.events) {
      expect(event.safeMetadata).not.toHaveProperty("credentialRef");
    }
  });

  it("blocks a connectionId that is actually a raw connection string", () => {
    const result = new FakeConnectorAdapter().execute(
      baseCommand({ connectionId: "Server=demo;Database=x;Password=fake-token-123" })
    );

    expect(result.status).toBe("blocked");
    expect(result.safeMetadata.realExecutionStarted).toBe(false);
    expect(JSON.stringify(result)).not.toContain("fake-token-123");
  });
});

describe("FakeConnectorAdapter — schema inspection stays fictitious", () => {
  it("returns a clearly fictitious schema inspection without real discovery", () => {
    const result = new FakeConnectorAdapter().execute(
      baseCommand({ capability: "inspect_schema", mode: "dry_run" })
    );

    expect(result.status).toBe("completed");
    expect(result.schemaInspection?.warnings).toContain("schema_inspection_is_fictitious");
    expect(result.schemaInspection?.tenantId).toBe("tenant_demo_001");
    expect(result.dataPreview).toBeUndefined();
  });

  it("masks every data preview and bounds it to the skeleton row cap", () => {
    const result = new FakeConnectorAdapter().execute(
      baseCommand({ mode: "preview", previewLimit: 999 })
    );

    expect(result.dataPreview?.masked).toBe(true);
    expect(result.dataPreview?.rowCount).toBeLessThanOrEqual(2);
    expect(result.warnings).toContain("fake_adapter_foundation_only");
  });
});
