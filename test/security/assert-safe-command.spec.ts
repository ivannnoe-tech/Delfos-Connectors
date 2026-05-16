import { describe, expect, it } from "vitest";
import {
  assertSafeCommand,
  ConnectorSafeCommandError,
  MAX_COMMAND_STRING_LENGTH
} from "../../src/index.js";

function captureCommandError(run: () => void): ConnectorSafeCommandError {
  try {
    run();
  } catch (error) {
    if (error instanceof ConnectorSafeCommandError) {
      return error;
    }
    throw error;
  }
  throw new Error("Expected assertSafeCommand to throw.");
}

function baseCommand(): Record<string, unknown> {
  return {
    executionRequestId: "exec_req_demo_001",
    tenantId: "tenant_demo_001",
    capability: "preview_dataset",
    mode: "preview",
    requestedAt: "2026-05-03T12:00:00.000Z",
    requestId: "req_demo_001",
    correlationId: "corr_demo_001",
    safeParameters: {
      logicalPeriod: "last_7_days"
    },
    metadata: {
      domain: "sales"
    }
  };
}

describe("assertSafeCommand", () => {
  it("rejects command without tenantId", () => {
    const command = baseCommand();
    delete command.tenantId;

    expect(() => assertSafeCommand(command)).toThrow("tenantId");
  });

  it("rejects command without executionRequestId", () => {
    const command = baseCommand();
    delete command.executionRequestId;

    expect(() => assertSafeCommand(command)).toThrow("executionRequestId");
  });

  it("rejects command without requestId", () => {
    const command = baseCommand();
    delete command.requestId;

    expect(() => assertSafeCommand(command)).toThrow("requestId");
  });

  it("rejects command without correlationId", () => {
    const command = baseCommand();
    delete command.correlationId;

    expect(() => assertSafeCommand(command)).toThrow("correlationId");
  });

  it("rejects command without capability", () => {
    const command = baseCommand();
    delete command.capability;

    expect(() => assertSafeCommand(command)).toThrow("capability");
  });

  it("rejects command without mode", () => {
    const command = baseCommand();
    delete command.mode;

    expect(() => assertSafeCommand(command)).toThrow("mode");
  });

  it("rejects command without requestedAt", () => {
    const command = baseCommand();
    delete command.requestedAt;

    expect(() => assertSafeCommand(command)).toThrow("requestedAt");
  });

  it("rejects command with invalid requestedAt", () => {
    expect(() =>
      assertSafeCommand({
        ...baseCommand(),
        requestedAt: "not-a-date"
      })
    ).toThrow("requestedAt");
  });

  it("accepts safe credentialRef", () => {
    const command = assertSafeCommand({
      ...baseCommand(),
      credentialRef: "cred_demo_001"
    });

    expect(command.credentialRef).toBe("cred_demo_001");
  });

  it("rejects credentialRef that looks like a secret", () => {
    expect(() =>
      assertSafeCommand({
        ...baseCommand(),
        credentialRef: "Bearer abcdefghijklmnop"
      })
    ).toThrow("credentialRef");
  });

  it("accepts safe connectionId", () => {
    const command = assertSafeCommand({
      ...baseCommand(),
      connectionId: "conn_demo_001"
    });

    expect(command.connectionId).toBe("conn_demo_001");
  });

  it("rejects connectionId that looks like a connection string", () => {
    expect(() =>
      assertSafeCommand({
        ...baseCommand(),
        connectionId: "Server=demo;Database=x;Password=not_allowed"
      })
    ).toThrow("connectionId");
  });

  it("sanitizes metadata and safeParameters", () => {
    const command = assertSafeCommand({
      ...baseCommand(),
      safeParameters: {
        period: "today",
        api_key: "not_allowed"
      },
      metadata: {
        password: "not_allowed",
        nested: {
          raw_payload: "not_allowed",
          safe: true
        }
      }
    });

    expect(command.safeParameters).toEqual({ period: "today" });
    expect(command.metadata).toEqual({ nested: { safe: true } });
  });

  describe("string length limits", () => {
    it("accepts a required identifier exactly at the maximum string length", () => {
      const atLimit = "a".repeat(MAX_COMMAND_STRING_LENGTH);

      const command = assertSafeCommand({ ...baseCommand(), tenantId: atLimit });

      expect(command.tenantId).toBe(atLimit);
    });

    it("rejects a required identifier above the maximum string length", () => {
      const oversized = "a".repeat(MAX_COMMAND_STRING_LENGTH + 1);

      const error = captureCommandError(() =>
        assertSafeCommand({ ...baseCommand(), tenantId: oversized })
      );

      expect(error.code).toBe("CONNECTOR_COMMAND_INVALID_FIELD");
      expect(error.category).toBe("validation");
      expect(error.retryable).toBe(false);
      expect(error.safeMessage).toContain("tenantId");
      expect(error.safeMessage).not.toContain(oversized);
      expect(JSON.stringify(error.safeMetadata)).not.toContain(oversized);
      expect(error.safeMetadata).toMatchObject({
        field: "tenantId",
        maxLength: MAX_COMMAND_STRING_LENGTH
      });
    });

    it("accepts an optional reference exactly at the maximum string length", () => {
      const atLimit = "a".repeat(MAX_COMMAND_STRING_LENGTH);

      const command = assertSafeCommand({ ...baseCommand(), datasetId: atLimit });

      expect(command.datasetId).toBe(atLimit);
    });

    it("rejects an optional reference above the maximum string length", () => {
      const oversized = "a".repeat(MAX_COMMAND_STRING_LENGTH + 1);

      const error = captureCommandError(() =>
        assertSafeCommand({ ...baseCommand(), datasetId: oversized })
      );

      expect(error.code).toBe("CONNECTOR_COMMAND_INVALID_FIELD");
      expect(error.safeMetadata).toMatchObject({ field: "datasetId" });
      expect(JSON.stringify(error)).not.toContain(oversized);
    });

    it("does not silently truncate an oversized field to the limit", () => {
      const oversized = "a".repeat(MAX_COMMAND_STRING_LENGTH + 1);

      const error = captureCommandError(() =>
        assertSafeCommand({ ...baseCommand(), tenantId: oversized })
      );

      expect(error.code).toBe("CONNECTOR_COMMAND_INVALID_FIELD");
    });

    it("still rejects a required identifier that is an empty string", () => {
      expect(() => assertSafeCommand({ ...baseCommand(), tenantId: "" })).toThrow("tenantId");
    });

    it("still rejects an optional reference that is an empty string", () => {
      const error = captureCommandError(() =>
        assertSafeCommand({ ...baseCommand(), datasetId: "" })
      );

      expect(error.code).toBe("CONNECTOR_COMMAND_INVALID_FIELD");
    });
  });
});
