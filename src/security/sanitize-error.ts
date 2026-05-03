import type {
  ConnectorExecutionError,
  ConnectorExecutionErrorCategory
} from "../contracts/connector-execution-error.js";
import type { ConnectorSafeMetadata } from "../contracts/connector-safe-metadata.js";
import { isForbiddenFieldName, isSuspiciousSecretValue } from "./forbidden-fields.js";
import { sanitizeMetadata } from "./sanitize-metadata.js";

const DEFAULT_SAFE_ERROR_CODE = "CONNECTOR_SAFE_ERROR";
const DEFAULT_SAFE_ERROR_MESSAGE =
  "Connector operation was blocked safely. No real runtime execution was started.";
const SAFE_ERROR_CODE_PATTERN = /^[A-Z][A-Z0-9_]{2,80}$/u;

export interface ConnectorErrorContext {
  readonly tenantId?: string;
  readonly executionRequestId?: string;
  readonly correlationId?: string;
  readonly requestId?: string;
  readonly occurredAt?: string;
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
    code: readSafeCode(safeError?.code),
    safeMessage: readSafeMessage(safeError?.safeMessage),
    category: readSafeCategory(safeError?.category),
    retryable: typeof safeError?.retryable === "boolean" ? safeError.retryable : false,
    tenantId: context.tenantId ?? "unknown",
    executionRequestId: context.executionRequestId ?? "unknown",
    correlationId: context.correlationId ?? "unknown",
    occurredAt: readOccurredAt(context.occurredAt),
    safeMetadata
  };
}

function asSafeConnectorErrorLike(error: unknown): SafeConnectorErrorLike | undefined {
  if (error === null || typeof error !== "object") {
    return undefined;
  }
  return error as SafeConnectorErrorLike;
}

function readSafeMessage(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    return DEFAULT_SAFE_ERROR_MESSAGE;
  }

  if (isSuspiciousSecretValue(value)) {
    return DEFAULT_SAFE_ERROR_MESSAGE;
  }

  const sanitized = sanitizeMetadata({ message: value }).message;
  return typeof sanitized === "string" ? sanitized.slice(0, 256) : DEFAULT_SAFE_ERROR_MESSAGE;
}

function readSafeCode(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    return DEFAULT_SAFE_ERROR_CODE;
  }

  const code = value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/gu, "_")
    .slice(0, 80);
  if (
    !SAFE_ERROR_CODE_PATTERN.test(code) ||
    isForbiddenFieldName(code) ||
    isSuspiciousSecretValue(value)
  ) {
    return DEFAULT_SAFE_ERROR_CODE;
  }

  return code;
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

function readOccurredAt(value: unknown): string {
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString();
    }
  }

  return new Date().toISOString();
}
