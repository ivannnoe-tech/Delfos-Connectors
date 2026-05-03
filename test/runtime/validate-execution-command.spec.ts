import { describe, expect, it } from "vitest";
import { validateExecutionCommand } from "../../src/index.js";

function baseCommand(): Record<string, unknown> {
  return {
    executionRequestId: "exec_req_demo_001",
    tenantId: "tenant_demo_001",
    capability: "preview_dataset",
    mode: "preview",
    requestedAt: "2026-05-03T12:00:00.000Z",
    requestId: "req_demo_001",
    correlationId: "corr_demo_001",
    safeParameters: {},
    metadata: {}
  };
}

describe("validateExecutionCommand", () => {
  it("returns an explicit invalid result instead of throwing raw errors", () => {
    const result = validateExecutionCommand({
      ...baseCommand(),
      token: "not_allowed"
    });

    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.error.code).toBe("CONNECTOR_COMMAND_FORBIDDEN_FIELD");
      expect(result.error.safeMessage).toBe("Connector command contains forbidden fields.");
      expect(result.error.safeMetadata).toEqual({
        fieldsCount: 1,
        capability: "preview_dataset",
        mode: "preview"
      });
    }
  });

  it("returns a sanitized command when valid", () => {
    const result = validateExecutionCommand({
      ...baseCommand(),
      metadata: {
        safe: true,
        secret: "not_allowed"
      }
    });

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.command.metadata).toEqual({ safe: true });
    }
  });
});
