import type { ConnectorExecutionError } from "../contracts/connector-execution-error.js";
import type {
  ConnectorExecutionResult,
  ConnectorExecutionStatus
} from "../contracts/connector-execution-result.js";
import type { ConnectorSafeMetadata } from "../contracts/connector-safe-metadata.js";
import { assertSafeOutboundUrl } from "../security/outbound-url-safety.js";
import { sanitizeError } from "../security/sanitize-error.js";
import { validateExecutionCommand } from "./validate-execution-command.js";

export interface OutboundHttpResponse {
  readonly statusCode: number;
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

/**
 * Real connector adapter for `rest_api` + `test_connection` (ADR-0040), gated
 * and read-only: it performs a single SSRF-validated https GET to verify
 * connectivity and returns only success/failure — never reads, returns or
 * persists client data. The secret is used just-in-time for the Authorization
 * header and is never logged or echoed.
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
    if (cmd.capability !== "test_connection" || cmd.sourceType !== "rest_api") {
      return buildResult(cmd, "not_supported", {
        realExecutionStarted: false,
        reason: "capability_or_source_not_supported"
      });
    }

    const baseUrl = readBaseUrl(cmd.safeParameters);
    if (baseUrl === undefined) {
      return this.blocked(
        cmd,
        "CONNECTOR_REST_BASE_URL_MISSING",
        "Connection base URL is required for test_connection.",
        "validation"
      );
    }

    let safeUrl: URL;
    try {
      safeUrl = assertSafeOutboundUrl(baseUrl);
    } catch {
      return this.blocked(
        cmd,
        "CONNECTOR_REST_UNSAFE_TARGET",
        "Connection target is not an allowed outbound destination.",
        "security"
      );
    }

    const headers: Record<string, string> = { accept: "application/json" };
    if (secret !== undefined && secret.length > 0) {
      headers.authorization = `Bearer ${secret}`;
    }

    try {
      const response = await this.httpClient.get({
        url: safeUrl.toString(),
        headers,
        timeoutMs: cmd.timeoutMs ?? this.timeoutMs
      });
      const ok = response.statusCode >= 200 && response.statusCode < 400;
      return buildResult(cmd, ok ? "completed" : "failed", {
        realExecutionStarted: true,
        statusCode: response.statusCode,
        sourceType: cmd.sourceType
      });
    } catch (error) {
      const safeError = sanitizeError(error, {
        tenantId: cmd.tenantId,
        executionRequestId: cmd.executionRequestId,
        correlationId: cmd.correlationId,
        occurredAt: deterministicTimestamp(cmd.requestedAt)
      });
      return buildResult(cmd, "failed", { realExecutionStarted: true }, safeError);
    }
  }

  private blocked(
    command: {
      readonly tenantId: string;
      readonly executionRequestId: string;
      readonly correlationId: string;
      readonly requestedAt: string;
    },
    code: string,
    message: string,
    category: ConnectorExecutionError["category"]
  ): ConnectorExecutionResult {
    const error: ConnectorExecutionError = {
      code,
      safeMessage: message,
      category,
      retryable: false,
      tenantId: command.tenantId,
      executionRequestId: command.executionRequestId,
      correlationId: command.correlationId,
      occurredAt: deterministicTimestamp(command.requestedAt),
      safeMetadata: {}
    };
    return buildResult(command, "blocked", { realExecutionStarted: false }, error);
  }
}

function readBaseUrl(safeParameters: ConnectorSafeMetadata): string | undefined {
  const value = safeParameters["baseUrl"];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function buildResult(
  command: unknown,
  status: ConnectorExecutionStatus,
  extraMetadata: ConnectorSafeMetadata,
  error?: ConnectorExecutionError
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
    ...(error === undefined ? {} : { error })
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
