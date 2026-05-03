import type { ConnectorCapability } from "./connector-capability.js";
import type { ConnectorExecutionMode } from "./connector-execution-mode.js";
import type { ConnectorExecutionStatus } from "./connector-execution-result.js";
import type { ConnectorSafeMetadata } from "./connector-safe-metadata.js";

export const CONNECTOR_EXECUTION_EVENT_TYPES = [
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

export type ConnectorExecutionEventType = (typeof CONNECTOR_EXECUTION_EVENT_TYPES)[number];

export interface ConnectorExecutionEvent {
  readonly tenantId: string;
  readonly executionRequestId: string;
  readonly eventType: ConnectorExecutionEventType;
  readonly status: ConnectorExecutionStatus;
  readonly capability: ConnectorCapability;
  readonly mode: ConnectorExecutionMode;
  readonly requestId: string;
  readonly correlationId: string;
  readonly occurredAt: string;
  readonly safeMessage: string;
  readonly safeMetadata: ConnectorSafeMetadata;
}

export interface ConnectorSanitizedLogEvent {
  readonly tenantId: string;
  readonly executionRequestId: string;
  readonly requestId: string;
  readonly correlationId: string;
  readonly level: "debug" | "info" | "warn" | "error";
  readonly event: string;
  readonly message: string;
  readonly occurredAt: string;
  readonly safeMetadata: ConnectorSafeMetadata;
}
