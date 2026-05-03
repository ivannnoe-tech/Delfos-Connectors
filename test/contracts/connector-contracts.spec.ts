import { describe, expect, it } from "vitest";
import {
  CONNECTOR_CAPABILITIES,
  CONNECTOR_EXECUTION_MODES,
  CONNECTOR_EXECUTION_STATUSES,
  type ConnectorExecutionCommand,
  type ConnectorExecutionContext,
  type ConnectorExecutionResult,
  type ConnectorSafeMetadata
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
