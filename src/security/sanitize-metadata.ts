import type {
  ConnectorSafeMetadata,
  ConnectorSafeMetadataValue
} from "../contracts/connector-safe-metadata.js";
import { isForbiddenFieldName, isSuspiciousSecretValue } from "./forbidden-fields.js";

const MAX_SAFE_STRING_LENGTH = 256;

export function sanitizeMetadata(input: unknown): ConnectorSafeMetadata {
  const sanitized = sanitizeValue(input, new WeakSet<object>());
  if (isSafeRecord(sanitized)) {
    return sanitized;
  }
  return {};
}

function sanitizeValue(
  input: unknown,
  seen: WeakSet<object>
): ConnectorSafeMetadataValue | undefined {
  if (input === null || typeof input === "number" || typeof input === "boolean") {
    return Number.isNaN(input) ? undefined : input;
  }

  if (typeof input === "string") {
    if (isSuspiciousSecretValue(input)) {
      return undefined;
    }
    return limitString(input);
  }

  if (input instanceof Date) {
    return input.toISOString();
  }

  if (Array.isArray(input)) {
    return input
      .map((item) => sanitizeValue(item, seen))
      .filter((item): item is ConnectorSafeMetadataValue => item !== undefined);
  }

  if (input === null || typeof input !== "object") {
    return undefined;
  }

  if (seen.has(input)) {
    return undefined;
  }
  seen.add(input);

  const output: Record<string, ConnectorSafeMetadataValue> = {};
  Object.entries(input as Record<string, unknown>).forEach(([key, value]) => {
    if (isForbiddenFieldName(key)) {
      return;
    }

    const sanitized = sanitizeValue(value, seen);
    if (sanitized !== undefined) {
      output[key] = sanitized;
    }
  });

  return output;
}

function limitString(value: string): string {
  if (value.length <= MAX_SAFE_STRING_LENGTH) {
    return value;
  }
  return `${value.slice(0, MAX_SAFE_STRING_LENGTH)}...`;
}

function isSafeRecord(
  value: ConnectorSafeMetadataValue | undefined
): value is ConnectorSafeMetadata {
  return (
    value !== undefined && value !== null && typeof value === "object" && !Array.isArray(value)
  );
}
