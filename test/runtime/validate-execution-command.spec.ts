import { describe, expect, it } from "vitest";
import { MAX_COMMAND_STRING_LENGTH, validateExecutionCommand } from "../../src/index.js";

function baseCommand(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    executionRequestId: "exec_req_demo_001",
    tenantId: "tenant_demo_001",
    capability: "preview_dataset",
    mode: "preview",
    requestedAt: "2026-05-03T12:00:00.000Z",
    requestId: "req_demo_001",
    correlationId: "corr_demo_001",
    safeParameters: {},
    metadata: {},
    ...overrides
  };
}

describe("validateExecutionCommand", () => {
  it("returns an explicit invalid result instead of throwing raw errors", () => {
    const result = validateExecutionCommand(baseCommand({ token: "not_allowed" }));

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
    const result = validateExecutionCommand(
      baseCommand({ metadata: { safe: true, secret: "not_allowed" } })
    );

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.command.metadata).toEqual({ safe: true });
    }
  });

  it("rejects a non-object command without throwing", () => {
    for (const invalid of [null, undefined, 42, "command", [baseCommand()]]) {
      const result = validateExecutionCommand(invalid);

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.category).toBe("validation");
        expect(result.error.tenantId).toBe("unknown");
      }
    }
  });

  describe("invalid command variants", () => {
    it("rejects a command missing tenantId", () => {
      const command = baseCommand();
      delete command.tenantId;

      const result = validateExecutionCommand(command);

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.code).toBe("CONNECTOR_COMMAND_REQUIRED_FIELD");
        expect(result.error.category).toBe("validation");
        expect(result.error.safeMetadata.field).toBe("tenantId");
      }
    });

    it("rejects an unsupported capability with a not_supported category", () => {
      const result = validateExecutionCommand(baseCommand({ capability: "delete_everything" }));

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.code).toBe("CONNECTOR_CAPABILITY_NOT_SUPPORTED");
        expect(result.error.category).toBe("not_supported");
        expect(result.error.retryable).toBe(false);
        expect(result.error).not.toHaveProperty("stack");
      }
    });

    it("rejects an unsupported mode with a not_supported category", () => {
      const result = validateExecutionCommand(baseCommand({ mode: "drop_tables" }));

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.code).toBe("CONNECTOR_MODE_NOT_SUPPORTED");
        expect(result.error.category).toBe("not_supported");
      }
    });

    it("rejects an invalid requestedAt timestamp", () => {
      const result = validateExecutionCommand(baseCommand({ requestedAt: "not-a-date" }));

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.code).toBe("CONNECTOR_COMMAND_INVALID_TIMESTAMP");
        expect(result.error.category).toBe("validation");
      }
    });

    it("rejects a forbidden field at the top level of the command", () => {
      const result = validateExecutionCommand(baseCommand({ accessToken: "fake-token-123" }));

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.code).toBe("CONNECTOR_COMMAND_FORBIDDEN_FIELD");
        expect(result.error.category).toBe("security");
      }
    });

    it("rejects an unknown command field as a security issue", () => {
      const result = validateExecutionCommand(baseCommand({ rawSqlQuery: "SELECT 1" }));

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.code).toBe("CONNECTOR_COMMAND_UNKNOWN_FIELD");
        expect(result.error.category).toBe("security");
      }
    });

    it("rejects a credentialRef that looks like a secret", () => {
      const result = validateExecutionCommand(
        baseCommand({ credentialRef: "Bearer fake-token-1234567890" })
      );

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.code).toBe("CONNECTOR_CREDENTIAL_REF_UNSAFE");
        expect(result.error.category).toBe("security");
      }
    });

    it("rejects a connectionId that is a raw connection string", () => {
      const result = validateExecutionCommand(
        baseCommand({ connectionId: "Server=demo;Database=x;Password=fake-token-123" })
      );

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.code).toBe("CONNECTOR_CONNECTION_ID_UNSAFE");
        expect(result.error.category).toBe("security");
      }
    });
  });

  describe("valid command envelope", () => {
    it("returns a sanitized envelope that preserves the isolation boundary", () => {
      const result = validateExecutionCommand(
        baseCommand({
          connectionId: "conn_demo_001",
          credentialRef: "cred_demo_001",
          safeParameters: { logicalPeriod: "last_7_days" },
          metadata: { domain: "sales" }
        })
      );

      expect(result.valid).toBe(true);
      if (result.valid) {
        expect(result.command.tenantId).toBe("tenant_demo_001");
        expect(result.command.credentialRef).toBe("cred_demo_001");
        expect(result.command.connectionId).toBe("conn_demo_001");
        expect(result.command.capability).toBe("preview_dataset");
        expect(result.command.mode).toBe("preview");
      }
    });

    it("normalizes requestedAt to a canonical ISO string", () => {
      const result = validateExecutionCommand(baseCommand({ requestedAt: "2026-05-03T12:00:00Z" }));

      expect(result.valid).toBe(true);
      if (result.valid) {
        expect(result.command.requestedAt).toBe("2026-05-03T12:00:00.000Z");
      }
    });

    it("drops a forbidden field nested inside metadata but keeps the command valid", () => {
      const result = validateExecutionCommand(
        baseCommand({ metadata: { domain: "sales", password: "fake-token-123" } })
      );

      expect(result.valid).toBe(true);
      if (result.valid) {
        expect(result.command.metadata).toEqual({ domain: "sales" });
      }
    });
  });

  describe("error envelope safety", () => {
    it("produces a structured envelope with no stack and no secret", () => {
      const result = validateExecutionCommand(
        baseCommand({ credentialRef: "password=fake-token-123" })
      );

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error).not.toHaveProperty("stack");
        expect(result.error).not.toHaveProperty("rawError");
        expect(result.error.retryable).toBe(false);
        expect(typeof result.error.occurredAt).toBe("string");
        expect(result.error.tenantId).toBe("tenant_demo_001");
        expect(JSON.stringify(result.error)).not.toContain("fake-token-123");
      }
    });

    it("uses the provided occurredAt for deterministic error envelopes", () => {
      const command = baseCommand();
      delete command.tenantId;

      const result = validateExecutionCommand(command, {
        occurredAt: "2026-05-03T12:00:00.000Z"
      });

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.occurredAt).toBe("2026-05-03T12:00:00.000Z");
      }
    });

    it("never leaks a forbidden command field name through the error envelope", () => {
      const result = validateExecutionCommand(
        baseCommand({ connectionString: "postgres://user:fake-token-123@host/db" })
      );

      expect(result.valid).toBe(false);
      if (!result.valid) {
        const serialized = JSON.stringify(result.error);
        expect(serialized).not.toContain("postgres://");
        expect(serialized).not.toContain("fake-token-123");
      }
    });
  });

  describe("string length limits", () => {
    it("rejects an oversized required identifier with a structured validation error", () => {
      const oversized = "a".repeat(MAX_COMMAND_STRING_LENGTH + 1);

      const result = validateExecutionCommand(baseCommand({ tenantId: oversized }));

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.code).toBe("CONNECTOR_COMMAND_INVALID_FIELD");
        expect(result.error.category).toBe("validation");
        expect(result.error.retryable).toBe(false);
      }
    });

    it("never echoes an oversized identifier into the error envelope", () => {
      const oversized = "z".repeat(MAX_COMMAND_STRING_LENGTH + 5000);

      const result = validateExecutionCommand(baseCommand({ tenantId: oversized }));

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(JSON.stringify(result.error)).not.toContain(oversized);
        expect(result.error.tenantId).toBe("unknown");
        expect(result.error.safeMessage).not.toContain(oversized);
      }
    });

    it("rejects an oversized optional reference", () => {
      const oversized = "a".repeat(MAX_COMMAND_STRING_LENGTH + 1);

      const result = validateExecutionCommand(baseCommand({ datasetId: oversized }));

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.code).toBe("CONNECTOR_COMMAND_INVALID_FIELD");
        expect(result.error.category).toBe("validation");
      }
    });

    it("accepts identifiers exactly at the maximum string length", () => {
      const atLimit = "a".repeat(MAX_COMMAND_STRING_LENGTH);

      const result = validateExecutionCommand(
        baseCommand({ tenantId: atLimit, datasetId: atLimit })
      );

      expect(result.valid).toBe(true);
      if (result.valid) {
        expect(result.command.tenantId).toBe(atLimit);
        expect(result.command.datasetId).toBe(atLimit);
      }
    });
  });
});
