import { describe, expect, it } from "vitest";
import {
  CONNECTOR_CAPABILITIES,
  CONNECTOR_ERROR_CATEGORIES,
  CONNECTOR_EXECUTION_EVENT_TYPES,
  CONNECTOR_EXECUTION_MODES,
  CONNECTOR_EXECUTION_STATUSES,
  isConnectorCapability,
  isConnectorExecutionMode,
  type ConnectorExecutionCommand,
  type ConnectorExecutionContext,
  type ConnectorExecutionError,
  type ConnectorExecutionEvent,
  type ConnectorExecutionResult,
  type ConnectorSafeMetadata,
  type ConnectorSanitizedLogEvent
} from "../../src/index.js";

describe("connector contracts", () => {
  it("exposes the approved capabilities, modes, statuses and envelope types", () => {
    expect(CONNECTOR_CAPABILITIES).toEqual([
      "test_connection",
      "inspect_schema",
      "preview_dataset",
      "execute_query_preview",
      "generate_report_preview",
      "export_report",
      "refresh_dashboard_data",
      "validate_mapping",
      "estimate_query_cost"
    ]);

    expect(CONNECTOR_EXECUTION_MODES).toEqual(["dry_run", "demo", "preview", "execute", "export"]);

    expect(CONNECTOR_EXECUTION_STATUSES).toEqual([
      "created",
      "queued",
      "accepted",
      "running",
      "blocked",
      "completed",
      "completed_demo",
      "failed",
      "cancelled",
      "expired",
      "not_supported"
    ]);

    const metadata: ConnectorSafeMetadata = { safe: true };
    const command: ConnectorExecutionCommand = {
      executionRequestId: "exec_req_demo_001",
      tenantId: "tenant_demo_001",
      capability: "preview_dataset",
      mode: "preview",
      requestedAt: "2026-05-03T12:00:00.000Z",
      requestId: "req_demo_001",
      correlationId: "corr_demo_001",
      safeParameters: metadata,
      metadata
    };
    const context: ConnectorExecutionContext = {
      tenantScope: {
        tenantId: command.tenantId,
        executionRequestId: command.executionRequestId,
        requestId: command.requestId,
        correlationId: command.correlationId
      },
      sourceScope: { tenantId: command.tenantId },
      capability: command.capability,
      mode: command.mode,
      requestId: command.requestId,
      correlationId: command.correlationId,
      limits: {},
      safeMetadata: metadata,
      requestedAt: command.requestedAt
    };
    const result: ConnectorExecutionResult = {
      tenantId: command.tenantId,
      executionRequestId: command.executionRequestId,
      status: "completed",
      capability: command.capability,
      mode: command.mode,
      requestId: command.requestId,
      correlationId: command.correlationId,
      startedAt: command.requestedAt,
      completedAt: command.requestedAt,
      durationMs: 0,
      safeMetadata: metadata,
      events: [],
      warnings: []
    };

    expect(context.tenantScope.tenantId).toBe(command.tenantId);
    expect(result.executionRequestId).toBe(command.executionRequestId);
  });

  it("keeps contracts source-agnostic for SQL, JSON, files and future sources", () => {
    const sourceTypes = ["sql_server", "postgresql", "mysql", "mongodb", "rest_json", "file_like"];

    sourceTypes.forEach((sourceType) => {
      const metadata: ConnectorSafeMetadata = {
        sourceType,
        sourcePath: "orders.items[].amount",
        fieldPath: "logical.amount",
        mappingKind: "field_path"
      };
      const command: ConnectorExecutionCommand = {
        executionRequestId: `exec_req_${sourceType}`,
        tenantId: "tenant_demo_001",
        sourceType,
        capability: "preview_dataset",
        mode: "preview",
        requestedAt: "2026-05-03T12:00:00.000Z",
        requestId: `req_${sourceType}`,
        correlationId: `corr_${sourceType}`,
        safeParameters: metadata,
        metadata
      };

      expect(command.sourceType).toBe(sourceType);
      expect(command.safeParameters).toEqual(metadata);
      expect(JSON.stringify(command).toLowerCase()).not.toContain("select ");
    });
  });
});

describe("capability and mode type guards", () => {
  it("accepts every declared capability and rejects everything else", () => {
    for (const capability of CONNECTOR_CAPABILITIES) {
      expect(isConnectorCapability(capability)).toBe(true);
    }

    for (const invalid of ["", "drop_table", "Preview_Dataset", null, undefined, 7, {}]) {
      expect(isConnectorCapability(invalid)).toBe(false);
    }
  });

  it("accepts every declared mode and rejects everything else", () => {
    for (const mode of CONNECTOR_EXECUTION_MODES) {
      expect(isConnectorExecutionMode(mode)).toBe(true);
    }

    for (const invalid of ["", "executes", "DEMO", null, undefined, 0, []]) {
      expect(isConnectorExecutionMode(invalid)).toBe(false);
    }
  });

  it("still recognizes execute and export as declared modes (skeleton blocks them at runtime)", () => {
    expect(isConnectorExecutionMode("execute")).toBe(true);
    expect(isConnectorExecutionMode("export")).toBe(true);
  });
});

describe("safe metadata typing", () => {
  it("allows nested primitives, arrays and objects within the safe metadata shape", () => {
    const metadata: ConnectorSafeMetadata = {
      stringValue: "ok",
      numberValue: 1,
      booleanValue: true,
      nullValue: null,
      arrayValue: [1, "two", false, null],
      nestedValue: { deep: { deeper: "value" } }
    };

    expect(metadata.nestedValue).toEqual({ deep: { deeper: "value" } });
    expect(Array.isArray(metadata.arrayValue)).toBe(true);
  });
});

describe("runtime envelope contracts", () => {
  it("requires tenantId on the command envelope as a non-optional isolation boundary", () => {
    const command: ConnectorExecutionCommand = {
      executionRequestId: "exec_req_demo_001",
      tenantId: "tenant_demo_001",
      capability: "test_connection",
      mode: "dry_run",
      requestedAt: "2026-05-03T12:00:00.000Z",
      requestId: "req_demo_001",
      correlationId: "corr_demo_001",
      safeParameters: {},
      metadata: {}
    };

    // @ts-expect-error tenantId is a mandatory boundary and cannot be omitted.
    const missingTenant: ConnectorExecutionCommand = {
      executionRequestId: command.executionRequestId,
      capability: command.capability,
      mode: command.mode,
      requestedAt: command.requestedAt,
      requestId: command.requestId,
      correlationId: command.correlationId,
      safeParameters: {},
      metadata: {}
    };

    expect(command.tenantId).toBe("tenant_demo_001");
    expect(missingTenant.executionRequestId).toBe("exec_req_demo_001");
  });

  it("models the error envelope with only structured safe fields", () => {
    const error: ConnectorExecutionError = {
      code: "CONNECTOR_SAFE_ERROR",
      safeMessage: "Connector operation was blocked safely.",
      category: "security",
      retryable: false,
      tenantId: "tenant_demo_001",
      executionRequestId: "exec_req_demo_001",
      correlationId: "corr_demo_001",
      occurredAt: "2026-05-03T12:00:00.000Z",
      safeMetadata: {}
    };

    expect(CONNECTOR_ERROR_CATEGORIES).toContain(error.category);
    expect(error).not.toHaveProperty("stack");
    expect(error).not.toHaveProperty("rawError");
  });

  it("models connector events with a constrained event type and a tenant boundary", () => {
    const event: ConnectorExecutionEvent = {
      tenantId: "tenant_demo_001",
      executionRequestId: "exec_req_demo_001",
      eventType: "blocked",
      status: "blocked",
      capability: "preview_dataset",
      mode: "preview",
      requestId: "req_demo_001",
      correlationId: "corr_demo_001",
      occurredAt: "2026-05-03T12:00:00.000Z",
      safeMessage: "Fake adapter blocked the command before any runtime action.",
      safeMetadata: {}
    };

    expect(CONNECTOR_EXECUTION_EVENT_TYPES).toContain(event.eventType);
    expect(event.tenantId).toBe("tenant_demo_001");
  });

  it("models sanitized log events with a level and a safe payload only", () => {
    const log: ConnectorSanitizedLogEvent = {
      tenantId: "tenant_demo_001",
      executionRequestId: "exec_req_demo_001",
      requestId: "req_demo_001",
      correlationId: "corr_demo_001",
      level: "warn",
      event: "command_blocked",
      message: "Connector command was blocked safely.",
      occurredAt: "2026-05-03T12:00:00.000Z",
      safeMetadata: {}
    };

    expect(["debug", "info", "warn", "error"]).toContain(log.level);
    expect(log.safeMetadata).toEqual({});
  });
});
