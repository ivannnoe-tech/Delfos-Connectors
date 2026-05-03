import type { ConnectorSafeMetadata } from "./connector-safe-metadata.js";

export const CONNECTOR_ERROR_CATEGORIES = [
  "validation",
  "security",
  "timeout",
  "not_supported",
  "runtime",
  "internal"
] as const;

export type ConnectorExecutionErrorCategory = (typeof CONNECTOR_ERROR_CATEGORIES)[number];

export interface ConnectorExecutionError {
  readonly code: string;
  readonly safeMessage: string;
  readonly category: ConnectorExecutionErrorCategory;
  readonly retryable: boolean;
  readonly tenantId: string;
  readonly executionRequestId: string;
  readonly correlationId: string;
  readonly occurredAt: string;
  readonly safeMetadata: ConnectorSafeMetadata;
}
