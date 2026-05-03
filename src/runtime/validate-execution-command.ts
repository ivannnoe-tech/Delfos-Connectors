import type { ConnectorExecutionCommand } from "../contracts/connector-execution-command.js";
import type { ConnectorExecutionError } from "../contracts/connector-execution-error.js";
import { assertSafeCommand } from "../security/assert-safe-command.js";
import { sanitizeError } from "../security/sanitize-error.js";
import { sanitizeMetadata } from "../security/sanitize-metadata.js";

export type ConnectorExecutionCommandValidationResult =
  | {
      readonly valid: true;
      readonly command: ConnectorExecutionCommand;
    }
  | {
      readonly valid: false;
      readonly error: ConnectorExecutionError;
    };

export function validateExecutionCommand(
  command: unknown
): ConnectorExecutionCommandValidationResult {
  try {
    return {
      valid: true,
      command: assertSafeCommand(command)
    };
  } catch (error) {
    const context = readSafeContext(command);
    return {
      valid: false,
      error: sanitizeError(error, context)
    };
  }
}

function readSafeContext(command: unknown): {
  readonly tenantId?: string;
  readonly executionRequestId?: string;
  readonly requestId?: string;
  readonly correlationId?: string;
  readonly safeMetadata: unknown;
} {
  if (command === null || typeof command !== "object" || Array.isArray(command)) {
    return { safeMetadata: {} };
  }

  const record = command as Record<string, unknown>;
  const context: {
    tenantId?: string;
    executionRequestId?: string;
    requestId?: string;
    correlationId?: string;
    safeMetadata: unknown;
  } = {
    safeMetadata: sanitizeMetadata({
      capability: record.capability,
      mode: record.mode
    })
  };

  const tenantId = readString(record.tenantId);
  const executionRequestId = readString(record.executionRequestId);
  const requestId = readString(record.requestId);
  const correlationId = readString(record.correlationId);

  if (tenantId !== undefined) {
    context.tenantId = tenantId;
  }
  if (executionRequestId !== undefined) {
    context.executionRequestId = executionRequestId;
  }
  if (requestId !== undefined) {
    context.requestId = requestId;
  }
  if (correlationId !== undefined) {
    context.correlationId = correlationId;
  }

  return context;
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
