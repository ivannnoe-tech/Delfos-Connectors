import { describe, expect, it } from "vitest";
import { sanitizeError } from "../../src/index.js";

describe("sanitizeError", () => {
  it("removes stack trace and raw error details", () => {
    const rawError = new Error("password=not_allowed");
    rawError.stack = "stack trace with secret token";

    const sanitized = sanitizeError(rawError, {
      tenantId: "tenant_demo_001",
      executionRequestId: "exec_req_demo_001",
      correlationId: "corr_demo_001",
      safeMetadata: {
        stackTrace: rawError.stack,
        safe: "kept"
      }
    });

    expect(sanitized).not.toHaveProperty("stack");
    expect(sanitized).not.toHaveProperty("rawError");
    expect(sanitized.safeMetadata).toEqual({ safe: "kept" });
    expect(JSON.stringify(sanitized)).not.toContain("stack trace");
    expect(JSON.stringify(sanitized)).not.toContain("token");
  });

  it("does not return error.toString() raw", () => {
    const rawError = {
      toString: () => "Error: connectionString=postgres://user:password@host/db"
    };

    const sanitized = sanitizeError(rawError, {
      tenantId: "tenant_demo_001",
      executionRequestId: "exec_req_demo_001",
      correlationId: "corr_demo_001"
    });

    expect(sanitized.safeMessage).toBe(
      "Connector operation was blocked safely. No real runtime execution was started."
    );
    expect(JSON.stringify(sanitized)).not.toContain("postgres://");
    expect(JSON.stringify(sanitized)).not.toContain("password");
  });

  it("does not trust sensitive external safeMessage values", () => {
    const sanitized = sanitizeError(
      {
        code: "CONNECTOR_EXTERNAL_ERROR",
        safeMessage: "Driver failed with password=not_allowed"
      },
      {
        tenantId: "tenant_demo_001",
        executionRequestId: "exec_req_demo_001",
        correlationId: "corr_demo_001"
      }
    );

    expect(sanitized.safeMessage).toBe(
      "Connector operation was blocked safely. No real runtime execution was started."
    );
    expect(JSON.stringify(sanitized)).not.toContain("not_allowed");
  });

  it("does not trust safeMessage values with token, secret or API key hints", () => {
    const messages = [
      "token leaked in upstream error",
      "secret leaked in upstream error",
      "API key leaked in upstream error"
    ];

    messages.forEach((safeMessage) => {
      const sanitized = sanitizeError(
        {
          code: "CONNECTOR_EXTERNAL_ERROR",
          safeMessage
        },
        {
          tenantId: "tenant_demo_001",
          executionRequestId: "exec_req_demo_001",
          correlationId: "corr_demo_001"
        }
      );

      expect(sanitized.safeMessage).toBe(
        "Connector operation was blocked safely. No real runtime execution was started."
      );
      expect(JSON.stringify(sanitized)).not.toContain(safeMessage);
    });
  });

  it("uses the default code when external error code looks sensitive", () => {
    const sanitized = sanitizeError(
      {
        code: "token_leaked",
        safeMessage: "A safe high-level error"
      },
      {
        tenantId: "tenant_demo_001",
        executionRequestId: "exec_req_demo_001",
        correlationId: "corr_demo_001",
        occurredAt: "2026-05-03T12:00:00.000Z"
      }
    );

    expect(sanitized.code).toBe("CONNECTOR_SAFE_ERROR");
    expect(sanitized.occurredAt).toBe("2026-05-03T12:00:00.000Z");
    expect(JSON.stringify(sanitized)).not.toContain("token_leaked");
  });
});
