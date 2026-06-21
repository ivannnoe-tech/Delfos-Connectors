import type { ConnectorExecutionResult } from "../contracts/connector-execution-result.js";
import { FakeConnectorAdapter } from "../runtime/fake-connector-adapter.js";
import { sanitizeError } from "../security/sanitize-error.js";

export interface DispatchHandlerResponse {
  readonly statusCode: number;
  readonly body: string;
}

/**
 * A connector adapter the dispatch receiver can delegate to. Defaults to the
 * deterministic {@link FakeConnectorAdapter}; a real adapter (e.g. REST
 * test_connection, ADR-0040) is opt-in via {@link createDispatchServer}, so real
 * execution stays OFF by default.
 */
export interface ConnectorAdapter {
  execute(
    command: unknown,
    secret?: string
  ): ConnectorExecutionResult | Promise<ConnectorExecutionResult>;
}

const fakeAdapter = new FakeConnectorAdapter();

/**
 * Handles a connector dispatch request body (ADR-0039). The body is
 * `{ command, secret? }`. The command is run through the configured adapter and
 * the result is a safe `ConnectorExecutionResult`. The secret is forwarded to
 * the adapter just-in-time (used only by a real adapter for outbound auth) and
 * is never logged or echoed (ADR-0037). Invalid JSON or a non-object body -> 400.
 */
export async function handleDispatchRequest(
  rawBody: string,
  adapter: ConnectorAdapter = fakeAdapter
): Promise<DispatchHandlerResponse> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return badRequest("CONNECTOR_DISPATCH_INVALID_JSON", "Request body is not valid JSON.");
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return badRequest("CONNECTOR_DISPATCH_INVALID_BODY", "Request body must be a JSON object.");
  }

  const command = (parsed as { readonly command?: unknown }).command;
  const secret = readSecret(parsed);

  let result: ConnectorExecutionResult;
  try {
    result = await adapter.execute(command, secret);
  } catch {
    // Adapters are expected to return a safe result, never throw; guard anyway.
    return serverError();
  }

  return { statusCode: 200, body: JSON.stringify(result) };
}

function readSecret(parsed: object): string | undefined {
  const value = (parsed as { readonly secret?: unknown }).secret;
  return typeof value === "string" ? value : undefined;
}

function badRequest(code: string, message: string): DispatchHandlerResponse {
  const error = sanitizeError(
    { code, safeMessage: message, category: "validation", retryable: false },
    {}
  );
  return { statusCode: 400, body: JSON.stringify({ error }) };
}

function serverError(): DispatchHandlerResponse {
  const error = sanitizeError(
    {
      code: "CONNECTOR_DISPATCH_ADAPTER_ERROR",
      safeMessage: "Connector dispatch failed.",
      category: "internal",
      retryable: false
    },
    {}
  );
  return { statusCode: 500, body: JSON.stringify({ error }) };
}
