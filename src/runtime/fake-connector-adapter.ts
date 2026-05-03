import type { ConnectorExecutionCommand } from "../contracts/connector-execution-command.js";
import type { ConnectorExecutionError } from "../contracts/connector-execution-error.js";
import type { ConnectorExecutionEvent } from "../contracts/connector-execution-event.js";
import type {
  ConnectorDataPreview,
  ConnectorExecutionResult,
  ConnectorExecutionStatus,
  ConnectorSchemaInspectionResult
} from "../contracts/connector-execution-result.js";
import type { ConnectorSafeMetadata } from "../contracts/connector-safe-metadata.js";
import { validateExecutionCommand } from "./validate-execution-command.js";

const SUPPORTED_FAKE_MODES = new Set(["demo", "dry_run", "preview"]);
const DEFAULT_FAKE_ERROR_TIMESTAMP = "2026-05-03T12:00:00.000Z";

export class FakeConnectorAdapter {
  public execute(command: unknown): ConnectorExecutionResult {
    const validation = validateExecutionCommand(command, {
      occurredAt: readDeterministicErrorTimestamp(command)
    });

    if (!validation.valid) {
      const status = validation.error.category === "not_supported" ? "not_supported" : "blocked";
      return blockedResult(command, validation.error, status);
    }

    if (!SUPPORTED_FAKE_MODES.has(validation.command.mode)) {
      return notSupportedResult(validation.command);
    }

    return successfulFakeResult(validation.command);
  }
}

function successfulFakeResult(command: ConnectorExecutionCommand): ConnectorExecutionResult {
  const startedAt = deterministicTimestamp(command, 0);
  const completedAt = deterministicTimestamp(command, 1);
  const status: ConnectorExecutionStatus = command.mode === "demo" ? "completed_demo" : "completed";
  const baseMetadata = buildBaseMetadata(command);
  const events = buildEvents(command, status);
  const dataPreview = buildDataPreview(command);
  const schemaInspection = buildSchemaInspection(command);

  return {
    tenantId: command.tenantId,
    executionRequestId: command.executionRequestId,
    status,
    capability: command.capability,
    mode: command.mode,
    requestId: command.requestId,
    correlationId: command.correlationId,
    startedAt,
    completedAt,
    durationMs: 1,
    safeMetadata: {
      ...baseMetadata,
      fakeAdapter: true,
      realExecutionStarted: false
    },
    ...(dataPreview === undefined ? {} : { dataPreview }),
    ...(schemaInspection === undefined ? {} : { schemaInspection }),
    events,
    warnings: ["fake_adapter_foundation_only"]
  };
}

function notSupportedResult(command: ConnectorExecutionCommand): ConnectorExecutionResult {
  const occurredAt = deterministicTimestamp(command, 0);
  const safeMetadata = {
    ...buildBaseMetadata(command),
    fakeAdapter: true,
    realExecutionStarted: false,
    reason: "mode_not_supported_in_skeleton"
  };

  return {
    tenantId: command.tenantId,
    executionRequestId: command.executionRequestId,
    status: "not_supported",
    capability: command.capability,
    mode: command.mode,
    requestId: command.requestId,
    correlationId: command.correlationId,
    startedAt: occurredAt,
    completedAt: occurredAt,
    durationMs: 0,
    safeMetadata,
    events: [
      makeEvent(
        command,
        "not_supported",
        "not_supported",
        "Fake adapter does not execute this mode."
      )
    ],
    warnings: ["real_execute_export_out_of_scope"],
    error: {
      code: "CONNECTOR_MODE_NOT_SUPPORTED_IN_SKELETON",
      safeMessage: "Fake adapter does not execute this mode in the skeleton foundation.",
      category: "not_supported",
      retryable: false,
      tenantId: command.tenantId,
      executionRequestId: command.executionRequestId,
      correlationId: command.correlationId,
      occurredAt,
      safeMetadata
    }
  };
}

function blockedResult(
  command: unknown,
  error: ConnectorExecutionError,
  status: "blocked" | "not_supported"
): ConnectorExecutionResult {
  const record =
    command !== null && typeof command === "object" ? (command as Record<string, unknown>) : {};
  const tenantId = readString(record.tenantId) ?? "unknown";
  const executionRequestId = readString(record.executionRequestId) ?? "unknown";
  const requestId = readString(record.requestId) ?? "unknown";
  const correlationId = readString(record.correlationId) ?? "unknown";
  const capability = readCapability(record.capability);
  const mode = readMode(record.mode);
  const now = error.occurredAt;

  return {
    tenantId,
    executionRequestId,
    status,
    capability,
    mode,
    requestId,
    correlationId,
    startedAt: now,
    completedAt: now,
    durationMs: 0,
    safeMetadata: {
      fakeAdapter: true,
      realExecutionStarted: false,
      reason: status === "blocked" ? "command_validation_failed" : "unsupported_command"
    },
    events: [
      {
        tenantId,
        executionRequestId,
        eventType: status,
        status,
        capability,
        mode,
        requestId,
        correlationId,
        occurredAt: now,
        safeMessage:
          status === "blocked"
            ? "Fake adapter blocked the command before any runtime action."
            : "Fake adapter does not support the requested command.",
        safeMetadata: {}
      }
    ],
    warnings: [],
    error
  };
}

function buildEvents(
  command: ConnectorExecutionCommand,
  finalStatus: "completed" | "completed_demo"
): readonly ConnectorExecutionEvent[] {
  return [
    makeEvent(command, "accepted", "accepted", "Fake adapter accepted a validated command."),
    makeEvent(command, "running", "running", "Fake adapter generated deterministic safe output."),
    makeEvent(command, finalStatus, finalStatus, "Fake adapter completed without real execution.")
  ];
}

function makeEvent(
  command: ConnectorExecutionCommand,
  eventType: ConnectorExecutionEvent["eventType"],
  status: ConnectorExecutionStatus,
  safeMessage: string
): ConnectorExecutionEvent {
  return {
    tenantId: command.tenantId,
    executionRequestId: command.executionRequestId,
    eventType,
    status,
    capability: command.capability,
    mode: command.mode,
    requestId: command.requestId,
    correlationId: command.correlationId,
    occurredAt: deterministicTimestamp(command, eventType.length),
    safeMessage,
    safeMetadata: buildBaseMetadata(command)
  };
}

function buildDataPreview(command: ConnectorExecutionCommand): ConnectorDataPreview | undefined {
  if (
    command.capability !== "preview_dataset" &&
    command.capability !== "execute_query_preview" &&
    command.capability !== "generate_report_preview" &&
    command.capability !== "refresh_dashboard_data"
  ) {
    return undefined;
  }

  const previewLimit = command.previewLimit ?? command.maxRows ?? 2;
  const limitedPreview = Math.min(previewLimit, 2);

  return {
    columns: ["period", "demo_count"],
    rows: [
      { period: "demo_period_001", demo_count: 10 },
      { period: "demo_period_002", demo_count: 20 }
    ].slice(0, limitedPreview),
    rowCount: limitedPreview,
    previewLimit,
    masked: true,
    ...(command.schemaMappingVersion === undefined
      ? {}
      : { schemaMappingVersion: command.schemaMappingVersion }),
    safeMetadata: buildBaseMetadata(command)
  };
}

function buildSchemaInspection(
  command: ConnectorExecutionCommand
): ConnectorSchemaInspectionResult | undefined {
  if (command.capability !== "inspect_schema") {
    return undefined;
  }

  return {
    tenantId: command.tenantId,
    executionRequestId: command.executionRequestId,
    ...(command.connectionId === undefined ? {} : { connectionId: command.connectionId }),
    ...(command.sourceType === undefined ? {} : { sourceType: command.sourceType }),
    ...(command.schemaMappingVersion === undefined
      ? {}
      : { schemaMappingVersion: command.schemaMappingVersion }),
    objects: [
      {
        name: "demo_object",
        type: "demo_entity",
        safeMetadata: { fake: true }
      }
    ],
    fields: [
      {
        objectName: "demo_object",
        name: "demo_field",
        logicalType: "string",
        nullable: false,
        safeMetadata: { fake: true }
      }
    ],
    warnings: ["schema_inspection_is_fictitious"],
    blockers: [],
    safeMetadata: buildBaseMetadata(command)
  };
}

function buildBaseMetadata(command: ConnectorExecutionCommand): ConnectorSafeMetadata {
  const metadata: ConnectorSafeMetadata = {
    capability: command.capability,
    mode: command.mode
  };

  if (command.sourceType !== undefined) {
    metadata.sourceType = command.sourceType;
  }
  if (command.schemaMappingVersion !== undefined) {
    metadata.schemaMappingVersion = command.schemaMappingVersion;
  }
  if (command.timeoutMs !== undefined) {
    metadata.timeoutMs = command.timeoutMs;
  }
  if (command.maxRows !== undefined) {
    metadata.maxRows = command.maxRows;
  }
  if (command.previewLimit !== undefined) {
    metadata.previewLimit = command.previewLimit;
  }

  return metadata;
}

function deterministicTimestamp(command: ConnectorExecutionCommand, offsetMs: number): string {
  const parsed = Date.parse(command.requestedAt);
  const base = Number.isNaN(parsed) ? Date.parse("2026-05-03T12:00:00.000Z") : parsed;
  return new Date(base + offsetMs).toISOString();
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function readCapability(value: unknown): ConnectorExecutionResult["capability"] {
  if (
    value === "test_connection" ||
    value === "inspect_schema" ||
    value === "preview_dataset" ||
    value === "execute_query_preview" ||
    value === "generate_report_preview" ||
    value === "export_report" ||
    value === "refresh_dashboard_data" ||
    value === "validate_mapping" ||
    value === "estimate_query_cost"
  ) {
    return value;
  }
  return "test_connection";
}

function readMode(value: unknown): ConnectorExecutionResult["mode"] {
  if (
    value === "dry_run" ||
    value === "demo" ||
    value === "preview" ||
    value === "execute" ||
    value === "export"
  ) {
    return value;
  }
  return "dry_run";
}

function readDeterministicErrorTimestamp(command: unknown): string {
  if (command !== null && typeof command === "object" && !Array.isArray(command)) {
    const requestedAt = (command as Record<string, unknown>).requestedAt;
    if (typeof requestedAt === "string") {
      const parsed = Date.parse(requestedAt);
      if (!Number.isNaN(parsed)) {
        return new Date(parsed).toISOString();
      }
    }
  }

  return DEFAULT_FAKE_ERROR_TIMESTAMP;
}
