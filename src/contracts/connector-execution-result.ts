import type { ConnectorCapability } from "./connector-capability.js";
import type { ConnectorExecutionError } from "./connector-execution-error.js";
import type { ConnectorExecutionEvent } from "./connector-execution-event.js";
import type { ConnectorExecutionMode } from "./connector-execution-mode.js";
import type { ConnectorSafeMetadata } from "./connector-safe-metadata.js";

export const CONNECTOR_EXECUTION_STATUSES = [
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
] as const;

export type ConnectorExecutionStatus = (typeof CONNECTOR_EXECUTION_STATUSES)[number];

export interface ConnectorDataPreview {
  readonly columns: readonly string[];
  readonly rows: readonly ConnectorSafeMetadata[];
  readonly rowCount: number;
  readonly previewLimit: number;
  readonly masked: boolean;
  readonly schemaMappingVersion?: string;
  readonly safeMetadata: ConnectorSafeMetadata;
}

export interface ConnectorSchemaInspectionObject {
  readonly name: string;
  readonly type: string;
  readonly safeMetadata: ConnectorSafeMetadata;
}

export interface ConnectorSchemaInspectionField {
  readonly objectName: string;
  readonly name: string;
  readonly logicalType: string;
  readonly nullable: boolean;
  readonly safeMetadata: ConnectorSafeMetadata;
}

export interface ConnectorSchemaInspectionResult {
  readonly tenantId: string;
  readonly executionRequestId: string;
  readonly connectionId?: string;
  readonly sourceType?: string;
  readonly schemaMappingVersion?: string;
  readonly objects: readonly ConnectorSchemaInspectionObject[];
  readonly fields: readonly ConnectorSchemaInspectionField[];
  readonly warnings: readonly string[];
  readonly blockers: readonly string[];
  readonly safeMetadata: ConnectorSafeMetadata;
}

export interface ConnectorExecutionResult {
  readonly tenantId: string;
  readonly executionRequestId: string;
  readonly status: ConnectorExecutionStatus;
  readonly capability: ConnectorCapability;
  readonly mode: ConnectorExecutionMode;
  readonly requestId: string;
  readonly correlationId: string;
  readonly startedAt: string;
  readonly completedAt: string;
  readonly durationMs: number;
  readonly safeMetadata: ConnectorSafeMetadata;
  readonly dataPreview?: ConnectorDataPreview;
  readonly schemaInspection?: ConnectorSchemaInspectionResult;
  readonly events: readonly ConnectorExecutionEvent[];
  readonly warnings: readonly string[];
  readonly error?: ConnectorExecutionError;
}
