import { describe, expect, it } from "vitest";
import { findForbiddenFields, sanitizeMetadata } from "../../src/index.js";

describe("sanitizeMetadata", () => {
  it("removes password, token and secret metadata recursively", () => {
    const sanitized = sanitizeMetadata({
      domain: "sales",
      password: "not_allowed",
      nested: {
        token: "not_allowed",
        safe: "kept",
        headers: {
          Authorization: "Bearer abcdefghijklmnop"
        }
      },
      list: [{ secret: "not_allowed" }, { safe: true }]
    });

    expect(sanitized).toEqual({
      domain: "sales",
      nested: {
        safe: "kept",
        headers: {}
      },
      list: [{}, { safe: true }]
    });
  });

  it("detects forbidden fields recursively with casing and separator variations", () => {
    const findings = findForbiddenFields({
      Password: "x",
      nested: {
        access_token: "x",
        refresh_token: "x",
        private_key: "x",
        api_key: "x",
        connection_string: "x",
        "Set-Cookie": "x",
        raw_response: "x",
        raw_payload: "x"
      }
    });

    expect(findings.map((finding) => finding.field)).toEqual([
      "Password",
      "access_token",
      "refresh_token",
      "private_key",
      "api_key",
      "connection_string",
      "Set-Cookie",
      "raw_response",
      "raw_payload"
    ]);
  });

  it("detects composed sensitive aliases recursively", () => {
    const findings = findForbiddenFields({
      secretValue: "x",
      nested: {
        dbPassword: "x",
        authToken: "x",
        apiToken: "x",
        bearerToken: "x",
        deeper: {
          databasePassword: "x",
          connectionSecret: "x",
          credentialSecret: "x"
        }
      }
    });

    expect(findings.map((finding) => finding.field)).toEqual([
      "secretValue",
      "dbPassword",
      "authToken",
      "apiToken",
      "bearerToken",
      "databasePassword",
      "connectionSecret",
      "credentialSecret"
    ]);
  });

  it("does not mutate the original object", () => {
    const original = {
      safe: "kept",
      nested: {
        password: "not_allowed"
      }
    };

    const sanitized = sanitizeMetadata(original);

    expect(sanitized).toEqual({ safe: "kept", nested: {} });
    expect(original).toEqual({
      safe: "kept",
      nested: {
        password: "not_allowed"
      }
    });
  });

  it("drops suspicious secret-looking values and limits long strings", () => {
    const sanitized = sanitizeMetadata({
      safe: "x".repeat(300),
      unsafe: "Authorization: Bearer abcdefghijklmnop"
    });

    expect(String(sanitized.safe).length).toBe(259);
    expect(sanitized).not.toHaveProperty("unsafe");
  });
});
