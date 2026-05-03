import type {
  ConnectorExecutionError,
  ConnectorExecutionErrorCategory
} from "../contracts/connector-execution-error.js";
import type { ConnectorSafeMetadata } from "../contracts/connector-safe-metadata.js";
import { sanitizeMetadata } from "./sanitize-metadata.js";

export interface ConnectorErrorContext {
  readonly tenantId?: string;
  readonly executionRequestId?: string;
  readonly correlationId?: string;
  readonly requestId?: string;
  readonly safeMetadata?: unknown;
}

export interface SafeConnectorErrorLike {
  readonly code?: unknown;
  readonly safeMessage?: unknown;
  readonly category?: unknown;
  readonly retryable?: unknown;
  readonly safeMetadata?: unknown;
}

export function sanitizeError(
  error: unknown,
  context: ConnectorErrorContext
): ConnectorExecutionError {
  const safeError = asSafeConnectorErrorLike(error);
  const safeMetadata = mergeSafeMetadata(safeError?.safeMetadata, context.safeMetadata);

  return {
    code: readSafeString(safeError?.code, "CONNECTOR_SAFE_ERROR"),
    safeMessage: readSafeString(
      safeError?.safeMessage,
      "Connector operation was blocked safely. No real runtime execution was started."
    ),
    category: readSafeCategory(safeError?.category),
    retryable: typeof safeError?.retryable === "boolean" ? safeError.retryable : false,
    tenantId: context.tenantId ?? "unknown",
    executionRequestId: context.executionRequestId ?? "unknown",
    correlationId: context.correlationId ?? "unknown",
    occurredAt: new Date().toISOString(),
    safeMetadata
  };
}

function asSafeConnectorErrorLike(error: unknown): SafeConnectorErrorLike | undefined {
  if (error === null || typeof error !== "object") {
    return undefined;
  }
  return error as SafeConnectorErrorLike;
}

function readSafeString(value: unknown, fallback: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    return fallback;
  }
  return value.slice(0, 256);
}

function readSafeCategory(value: unknown): ConnectorExecutionErrorCategory {
  if (
    value === "validation" ||
    value === "security" ||
    value === "timeout" ||
    value === "not_supported" ||
    value === "runtime" ||
    value === "internal"
  ) {
    return value;
  }
  return "internal";
}

function mergeSafeMetadata(left: unknown, right: unknown): ConnectorSafeMetadata {
  return {
    ...sanitizeMetadata(left),
    ...sanitizeMetadata(right)
  };
}
