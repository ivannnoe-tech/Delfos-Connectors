import {
  isConnectorCapability,
  type ConnectorCapability
} from "../contracts/connector-capability.js";
import type { ConnectorExecutionCommand } from "../contracts/connector-execution-command.js";
import {
  isConnectorExecutionMode,
  type ConnectorExecutionMode
} from "../contracts/connector-execution-mode.js";
import type { ConnectorSafeMetadata } from "../contracts/connector-safe-metadata.js";
import {
  findForbiddenFields,
  isSuspiciousConnectionId,
  isSuspiciousCredentialRef
} from "./forbidden-fields.js";
import { sanitizeMetadata } from "./sanitize-metadata.js";

const ALLOWED_COMMAND_FIELDS = new Set([
  "executionRequestId",
  "tenantId",
  "actorId",
  "actorRole",
  "connectionId",
  "credentialRef",
  "datasetId",
  "fieldMappingId",
  "queryDefinitionId",
  "dashboardDefinitionId",
  "reportDefinitionId",
  "sourceType",
  "capability",
  "mode",
  "requestedAt",
  "requestId",
  "correlationId",
  "safeParameters",
  "schemaMappingVersion",
  "maxRows",
  "timeoutMs",
  "previewLimit",
  "metadata"
]);

export class ConnectorSafeCommandError extends Error {
  public readonly code: string;
  public readonly safeMessage: string;
  public readonly category: "validation" | "security" | "not_supported";
  public readonly retryable: boolean;
  public readonly safeMetadata: ConnectorSafeMetadata;

  public constructor(
    code: string,
    safeMessage: string,
    category: "validation" | "security" | "not_supported",
    safeMetadata: ConnectorSafeMetadata = {}
  ) {
    super(safeMessage);
    this.name = "ConnectorSafeCommandError";
    this.code = code;
    this.safeMessage = safeMessage;
    this.category = category;
    this.retryable = false;
    this.safeMetadata = safeMetadata;
  }
}

export function assertSafeCommand(command: unknown): ConnectorExecutionCommand {
  if (!isPlainRecord(command)) {
    throwCommandError("CONNECTOR_COMMAND_INVALID", "Connector command must be an object.");
  }

  const forbiddenFields = findForbiddenFields(command).filter(
    (finding) =>
      !finding.path.startsWith("$.metadata.") && !finding.path.startsWith("$.safeParameters.")
  );
  if (forbiddenFields.length > 0) {
    throwCommandError(
      "CONNECTOR_COMMAND_FORBIDDEN_FIELD",
      "Connector command contains forbidden fields.",
      "security",
      {
        fieldsCount: forbiddenFields.length
      }
    );
  }

  Object.keys(command).forEach((key) => {
    if (!ALLOWED_COMMAND_FIELDS.has(key)) {
      throwCommandError(
        "CONNECTOR_COMMAND_UNKNOWN_FIELD",
        "Connector command contains unsupported fields.",
        "security",
        {
          field: key
        }
      );
    }
  });

  const tenantId = readRequiredString(command, "tenantId");
  const executionRequestId = readRequiredString(command, "executionRequestId");
  const requestId = readRequiredString(command, "requestId");
  const correlationId = readRequiredString(command, "correlationId");
  const capability = readCapability(command.capability);
  const mode = readMode(command.mode);
  const requestedAt = readRequiredIsoString(command, "requestedAt");
  const credentialRef = readOptionalString(command.credentialRef);
  const connectionId = readOptionalString(command.connectionId);

  if (credentialRef !== undefined && isSuspiciousCredentialRef(credentialRef)) {
    throwCommandError(
      "CONNECTOR_CREDENTIAL_REF_UNSAFE",
      "credentialRef looks unsafe for connector runtime.",
      "security"
    );
  }

  if (connectionId !== undefined && isSuspiciousConnectionId(connectionId)) {
    throwCommandError(
      "CONNECTOR_CONNECTION_ID_UNSAFE",
      "connectionId looks unsafe for connector runtime.",
      "security"
    );
  }

  return removeUndefined({
    executionRequestId,
    tenantId,
    actorId: readOptionalString(command.actorId),
    actorRole: readOptionalString(command.actorRole),
    connectionId,
    credentialRef,
    datasetId: readOptionalString(command.datasetId),
    fieldMappingId: readOptionalString(command.fieldMappingId),
    queryDefinitionId: readOptionalString(command.queryDefinitionId),
    dashboardDefinitionId: readOptionalString(command.dashboardDefinitionId),
    reportDefinitionId: readOptionalString(command.reportDefinitionId),
    sourceType: readOptionalString(command.sourceType),
    capability,
    mode,
    requestedAt,
    requestId,
    correlationId,
    safeParameters: sanitizeMetadata(command.safeParameters),
    schemaMappingVersion: readOptionalString(command.schemaMappingVersion),
    maxRows: readOptionalPositiveInteger(command.maxRows, "maxRows"),
    timeoutMs: readOptionalPositiveInteger(command.timeoutMs, "timeoutMs"),
    previewLimit: readOptionalPositiveInteger(command.previewLimit, "previewLimit"),
    metadata: sanitizeMetadata(command.metadata)
  });
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readRequiredString(record: Record<string, unknown>, field: string): string {
  const value = record[field];
  if (typeof value !== "string" || value.trim().length === 0) {
    throwCommandError(
      "CONNECTOR_COMMAND_REQUIRED_FIELD",
      `Connector command missing ${field}.`,
      "validation",
      {
        field
      }
    );
  }
  return value;
}

function readOptionalString(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== "string" || value.trim().length === 0) {
    throwCommandError(
      "CONNECTOR_COMMAND_INVALID_FIELD",
      "Connector command contains invalid string field."
    );
  }
  return value;
}

function readRequiredIsoString(record: Record<string, unknown>, field: string): string {
  const value = readRequiredString(record, field);
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) {
    throwCommandError(
      "CONNECTOR_COMMAND_INVALID_TIMESTAMP",
      `Connector command contains invalid ${field}.`,
      "validation",
      {
        field
      }
    );
  }
  return new Date(parsed).toISOString();
}

function readCapability(value: unknown): ConnectorCapability {
  if (!isConnectorCapability(value)) {
    throwCommandError(
      "CONNECTOR_CAPABILITY_NOT_SUPPORTED",
      "Connector capability is not supported.",
      "not_supported"
    );
  }
  return value;
}

function readMode(value: unknown): ConnectorExecutionMode {
  if (!isConnectorExecutionMode(value)) {
    throwCommandError(
      "CONNECTOR_MODE_NOT_SUPPORTED",
      "Connector execution mode is not supported.",
      "not_supported"
    );
  }
  return value;
}

function readOptionalPositiveInteger(value: unknown, field: string): number | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (!Number.isInteger(value) || typeof value !== "number" || value <= 0) {
    throwCommandError(
      "CONNECTOR_COMMAND_INVALID_LIMIT",
      `Connector command contains invalid ${field}.`,
      "validation",
      {
        field
      }
    );
  }
  return value;
}

function throwCommandError(
  code: string,
  safeMessage: string,
  category: "validation" | "security" | "not_supported" = "validation",
  safeMetadata: ConnectorSafeMetadata = {}
): never {
  throw new ConnectorSafeCommandError(code, safeMessage, category, safeMetadata);
}

function removeUndefined(input: {
  [K in keyof ConnectorExecutionCommand]: ConnectorExecutionCommand[K] | undefined;
}): ConnectorExecutionCommand {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined)
  ) as unknown as ConnectorExecutionCommand;
}
