import type { ConnectorExecutionError } from "../contracts/connector-execution-error.js";
import type {
  ConnectorDataPreview,
  ConnectorExecutionResult,
  ConnectorExecutionStatus
} from "../contracts/connector-execution-result.js";
import type { ConnectorSafeMetadata } from "../contracts/connector-safe-metadata.js";
import { assertSafeOutboundUrl } from "../security/outbound-url-safety.js";
import { sanitizeError } from "../security/sanitize-error.js";
import { sanitizeMetadata } from "../security/sanitize-metadata.js";
import { validateExecutionCommand } from "./validate-execution-command.js";

export interface OutboundHttpResponse {
  readonly statusCode: number;
  readonly body?: string;
}

/** Minimal outbound HTTP seam, injected so the adapter logic stays testable. */
export interface OutboundHttpClient {
  get(input: {
    readonly url: string;
    readonly headers: Record<string, string>;
    readonly timeoutMs: number;
  }): Promise<OutboundHttpResponse>;
}

const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_PREVIEW_LIMIT = 10;
const MAX_PREVIEW_LIMIT = 50;
const MAX_PREVIEW_BYTES = 256_000;

type ValidatedCommand = Extract<
  ReturnType<typeof validateExecutionCommand>,
  { valid: true }
>["command"];

/**
 * Real connector adapter for `rest_api` (ADR-0040/0041), gated and read-only.
 * Supports `test_connection` (connectivity only) and `preview_dataset` (a
 * limited, masked, column-allowlisted sample). It performs SSRF-validated https
 * GETs, uses the secret just-in-time as a Bearer header (never logged/echoed),
 * and never persists client data.
 */
export class RestTestConnectionAdapter {
  constructor(
    private readonly httpClient: OutboundHttpClient,
    private readonly timeoutMs: number = DEFAULT_TIMEOUT_MS
  ) {}

  async execute(command: unknown, secret?: string): Promise<ConnectorExecutionResult> {
    const validation = validateExecutionCommand(command, {
      occurredAt: deterministicTimestamp((command as Record<string, unknown> | null)?.requestedAt)
    });
    if (!validation.valid) {
      const status = validation.error.category === "not_supported" ? "not_supported" : "blocked";
      return buildResult(command, status, { realExecutionStarted: false }, validation.error);
    }

    const cmd = validation.command;
    if (cmd.sourceType !== "rest_api") {
      return buildResult(cmd, "not_supported", {
        realExecutionStarted: false,
        reason: "source_not_supported"
      });
    }
    if (cmd.capability === "test_connection") {
      return this.testConnection(cmd, secret);
    }
    if (cmd.capability === "preview_dataset") {
      return this.previewDataset(cmd, secret);
    }
    return buildResult(cmd, "not_supported", {
      realExecutionStarted: false,
      reason: "capability_not_supported"
    });
  }

  private async testConnection(
    cmd: ValidatedCommand,
    secret?: string
  ): Promise<ConnectorExecutionResult> {
    const target = this.prepareUrl(cmd);
    if ("blocked" in target) {
      return target.blocked;
    }

    try {
      const response = await this.httpClient.get({
        url: target.url.toString(),
        headers: this.authHeaders(secret),
        timeoutMs: cmd.timeoutMs ?? this.timeoutMs
      });
      const ok = response.statusCode >= 200 && response.statusCode < 400;
      return buildResult(cmd, ok ? "completed" : "failed", {
        realExecutionStarted: true,
        statusCode: response.statusCode,
        sourceType: "rest_api"
      });
    } catch (error) {
      return buildResult(cmd, "failed", { realExecutionStarted: true }, this.safeError(cmd, error));
    }
  }

  private async previewDataset(
    cmd: ValidatedCommand,
    secret?: string
  ): Promise<ConnectorExecutionResult> {
    const target = this.prepareUrl(cmd);
    if ("blocked" in target) {
      return target.blocked;
    }

    const columns = readColumns(cmd.safeParameters);
    if (columns.length === 0) {
      return this.blocked(
        cmd,
        "CONNECTOR_REST_PREVIEW_COLUMNS_REQUIRED",
        "Preview requires an explicit column allowlist.",
        "validation"
      );
    }
    const previewLimit = clampLimit(
      cmd.previewLimit ?? readNumber(cmd.safeParameters["previewLimit"])
    );

    try {
      const response = await this.httpClient.get({
        url: target.url.toString(),
        headers: this.authHeaders(secret),
        timeoutMs: cmd.timeoutMs ?? this.timeoutMs
      });
      if (response.statusCode < 200 || response.statusCode >= 300) {
        return buildResult(cmd, "failed", {
          realExecutionStarted: true,
          statusCode: response.statusCode
        });
      }

      const body = response.body ?? "";
      if (body.length > MAX_PREVIEW_BYTES) {
        return buildResult(cmd, "failed", {
          realExecutionStarted: true,
          reason: "response_too_large"
        });
      }

      const preview = buildPreview(cmd, columns, body, previewLimit);
      return buildResult(
        cmd,
        "completed",
        { realExecutionStarted: true, statusCode: response.statusCode, sourceType: "rest_api" },
        undefined,
        preview
      );
    } catch (error) {
      return buildResult(cmd, "failed", { realExecutionStarted: true }, this.safeError(cmd, error));
    }
  }

  private prepareUrl(
    cmd: ValidatedCommand
  ): { readonly url: URL } | { readonly blocked: ConnectorExecutionResult } {
    const baseUrl = readBaseUrl(cmd.safeParameters);
    if (baseUrl === undefined) {
      return {
        blocked: this.blocked(
          cmd,
          "CONNECTOR_REST_BASE_URL_MISSING",
          "Connection base URL is required.",
          "validation"
        )
      };
    }
    try {
      return { url: assertSafeOutboundUrl(baseUrl) };
    } catch {
      return {
        blocked: this.blocked(
          cmd,
          "CONNECTOR_REST_UNSAFE_TARGET",
          "Connection target is not an allowed outbound destination.",
          "security"
        )
      };
    }
  }

  private authHeaders(secret?: string): Record<string, string> {
    const headers: Record<string, string> = { accept: "application/json" };
    if (secret !== undefined && secret.length > 0) {
      headers.authorization = `Bearer ${secret}`;
    }
    return headers;
  }

  private safeError(cmd: ValidatedCommand, error: unknown): ConnectorExecutionError {
    return sanitizeError(error, {
      tenantId: cmd.tenantId,
      executionRequestId: cmd.executionRequestId,
      correlationId: cmd.correlationId,
      occurredAt: deterministicTimestamp(cmd.requestedAt)
    });
  }

  private blocked(
    cmd: ValidatedCommand,
    code: string,
    message: string,
    category: ConnectorExecutionError["category"]
  ): ConnectorExecutionResult {
    const error: ConnectorExecutionError = {
      code,
      safeMessage: message,
      category,
      retryable: false,
      tenantId: cmd.tenantId,
      executionRequestId: cmd.executionRequestId,
      correlationId: cmd.correlationId,
      occurredAt: deterministicTimestamp(cmd.requestedAt),
      safeMetadata: {}
    };
    return buildResult(cmd, "blocked", { realExecutionStarted: false }, error);
  }
}

function readBaseUrl(safeParameters: ConnectorSafeMetadata): string | undefined {
  const value = safeParameters["baseUrl"];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function readColumns(safeParameters: ConnectorSafeMetadata): string[] {
  const value = safeParameters["columns"];
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(
    (column): column is string => typeof column === "string" && column.length > 0
  );
}

function readNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function clampLimit(value: number | undefined): number {
  const base = value === undefined ? DEFAULT_PREVIEW_LIMIT : Math.floor(value);
  return Math.min(Math.max(base, 1), MAX_PREVIEW_LIMIT);
}

function buildPreview(
  cmd: ValidatedCommand,
  columns: readonly string[],
  body: string,
  previewLimit: number
): ConnectorDataPreview {
  const rows = parseRows(body)
    .slice(0, previewLimit)
    .map((row) => maskRow(row, columns));

  return {
    columns: [...columns],
    rows,
    rowCount: rows.length,
    previewLimit,
    masked: true,
    ...(cmd.schemaMappingVersion === undefined
      ? {}
      : { schemaMappingVersion: cmd.schemaMappingVersion }),
    safeMetadata: { capability: cmd.capability, mode: cmd.mode }
  };
}

function parseRows(body: string): unknown[] {
  try {
    const parsed: unknown = JSON.parse(body);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    if (parsed !== null && typeof parsed === "object") {
      const data = (parsed as { readonly data?: unknown }).data;
      if (Array.isArray(data)) {
        return data;
      }
    }
  } catch {
    // Non-JSON / malformed -> empty preview.
  }
  return [];
}

function maskRow(row: unknown, columns: readonly string[]): ConnectorSafeMetadata {
  const picked: Record<string, unknown> = {};
  if (row !== null && typeof row === "object" && !Array.isArray(row)) {
    const record = row as Record<string, unknown>;
    for (const column of columns) {
      if (Object.prototype.hasOwnProperty.call(record, column)) {
        picked[column] = record[column];
      }
    }
  }
  // Allowlist + sanitize (drops forbidden/suspicious values), and flag masked.
  return sanitizeMetadata(picked);
}

function buildResult(
  command: unknown,
  status: ConnectorExecutionStatus,
  extraMetadata: ConnectorSafeMetadata,
  error?: ConnectorExecutionError,
  dataPreview?: ConnectorDataPreview
): ConnectorExecutionResult {
  const record =
    command !== null && typeof command === "object" ? (command as Record<string, unknown>) : {};
  const tenantId = readString(record.tenantId) ?? "unknown";
  const executionRequestId = readString(record.executionRequestId) ?? "unknown";
  const requestId = readString(record.requestId) ?? "unknown";
  const correlationId = readString(record.correlationId) ?? "unknown";
  const capability = readCapability(record.capability);
  const mode = readMode(record.mode);
  const at = deterministicTimestamp(record.requestedAt);
  const safeMetadata: ConnectorSafeMetadata = { capability, mode, ...extraMetadata };

  return {
    tenantId,
    executionRequestId,
    status,
    capability,
    mode,
    requestId,
    correlationId,
    startedAt: at,
    completedAt: at,
    durationMs: 0,
    safeMetadata,
    events: [],
    warnings: [],
    ...(error === undefined ? {} : { error }),
    ...(dataPreview === undefined ? {} : { dataPreview })
  };
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function readCapability(value: unknown): ConnectorExecutionResult["capability"] {
  const allowed = [
    "test_connection",
    "inspect_schema",
    "preview_dataset",
    "execute_query_preview",
    "generate_report_preview",
    "export_report",
    "refresh_dashboard_data",
    "validate_mapping",
    "estimate_query_cost"
  ] as const;
  return (allowed as readonly string[]).includes(value as string)
    ? (value as ConnectorExecutionResult["capability"])
    : "test_connection";
}

function readMode(value: unknown): ConnectorExecutionResult["mode"] {
  const allowed = ["dry_run", "demo", "preview", "execute", "export"] as const;
  return (allowed as readonly string[]).includes(value as string)
    ? (value as ConnectorExecutionResult["mode"])
    : "execute";
}

function deterministicTimestamp(requestedAt: unknown): string {
  if (typeof requestedAt === "string") {
    const parsed = Date.parse(requestedAt);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString();
    }
  }
  return "2026-05-03T12:00:00.000Z";
}
