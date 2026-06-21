import { FakeConnectorAdapter } from "../runtime/fake-connector-adapter.js";
import { sanitizeError } from "../security/sanitize-error.js";

export interface DispatchHandlerResponse {
  readonly statusCode: number;
  readonly body: string;
}

const adapter = new FakeConnectorAdapter();

/**
 * Handles a connector dispatch request body (ADR-0039). The body is
 * `{ command, secret? }`: the command is validated and run through the fake
 * adapter (no real source execution — execute/export return `not_supported`),
 * and the result is a safe `ConnectorExecutionResult`. The dispatched secret is
 * intentionally **never** read, logged, used or echoed (ADR-0037).
 */
export function handleDispatchRequest(rawBody: string): DispatchHandlerResponse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return badRequest("CONNECTOR_DISPATCH_INVALID_JSON", "Request body is not valid JSON.");
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return badRequest("CONNECTOR_DISPATCH_INVALID_BODY", "Request body must be a JSON object.");
  }

  // `secret` (if present) is deliberately not read: the skeleton performs no
  // real execution, so the plaintext is dropped without touching it.
  const command = (parsed as { readonly command?: unknown }).command;
  const result = adapter.execute(command);

  return { statusCode: 200, body: JSON.stringify(result) };
}

function badRequest(code: string, message: string): DispatchHandlerResponse {
  const error = sanitizeError(
    { code, safeMessage: message, category: "validation", retryable: false },
    {}
  );
  return { statusCode: 400, body: JSON.stringify({ error }) };
}
