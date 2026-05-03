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
});
