import { describe, expect, it } from "vitest";
import {
  findForbiddenFields,
  isForbiddenFieldName,
  isSuspiciousConnectionId,
  isSuspiciousCredentialRef,
  isSuspiciousSecretValue,
  normalizeFieldName
} from "../../src/index.js";

describe("normalizeFieldName", () => {
  it("lowercases and strips non-alphanumeric separators", () => {
    expect(normalizeFieldName("Access-Token")).toBe("accesstoken");
    expect(normalizeFieldName("access_token")).toBe("accesstoken");
    expect(normalizeFieldName("ACCESS TOKEN")).toBe("accesstoken");
    expect(normalizeFieldName("access.token")).toBe("accesstoken");
  });

  it("collapses casing and separator variants to the same canonical form", () => {
    const variants = ["clientSecret", "client_secret", "Client-Secret", "CLIENT SECRET"];
    const normalized = new Set(variants.map(normalizeFieldName));

    expect(normalized.size).toBe(1);
    expect([...normalized][0]).toBe("clientsecret");
  });

  it("returns an empty string when there is nothing alphanumeric", () => {
    expect(normalizeFieldName("---")).toBe("");
  });
});

describe("isForbiddenFieldName", () => {
  it("flags exact forbidden field names regardless of casing or separators", () => {
    for (const name of [
      "password",
      "Password",
      "PASSWORD",
      "access_token",
      "Access-Token",
      "refreshToken",
      "client_secret",
      "private-key",
      "apiKey",
      "connection_string",
      "Authorization",
      "set-cookie",
      "stackTrace",
      "raw_payload"
    ]) {
      expect(isForbiddenFieldName(name)).toBe(true);
    }
  });

  it("flags composed names that merely contain a forbidden fragment", () => {
    for (const name of [
      "dbPassword",
      "userPasswordHash",
      "authToken",
      "bearerToken",
      "myApiKey",
      "primaryConnectionString"
    ]) {
      expect(isForbiddenFieldName(name)).toBe(true);
    }
  });

  it("does not flag genuinely safe reference field names", () => {
    for (const name of [
      "tenantId",
      "connectionId",
      "credentialRef",
      "datasetId",
      "capability",
      "mode",
      "sourceType",
      "schemaMappingVersion"
    ]) {
      expect(isForbiddenFieldName(name)).toBe(false);
    }
  });
});

describe("isSuspiciousSecretValue", () => {
  it("flags assignment-style secret leaks", () => {
    expect(isSuspiciousSecretValue("password=hunter2")).toBe(true);
    expect(isSuspiciousSecretValue("access_token: fake-token-123")).toBe(true);
    expect(isSuspiciousSecretValue("Authorization: Bearer xyz")).toBe(true);
  });

  it("flags bearer and basic auth header values", () => {
    expect(isSuspiciousSecretValue("Bearer fake-token-1234567890")).toBe(true);
    expect(isSuspiciousSecretValue("Basic ZmFrZTpmYWtlMTIzNDU2")).toBe(true);
  });

  it("flags raw connection-string URIs for every supported driver scheme", () => {
    for (const uri of [
      "postgres://user:fake-token-123@host:5432/db",
      "postgresql://user:fake-token-123@host/db",
      "mysql://user:fake-token-123@host/db",
      "mongodb://user:fake-token-123@host/db",
      "sqlserver://host;database=db",
      "mssql://host;database=db"
    ]) {
      expect(isSuspiciousSecretValue(uri)).toBe(true);
    }
  });

  it("flags ADO-style connection strings carrying a password", () => {
    expect(
      isSuspiciousSecretValue("Server=db.example.com;Database=delfos;User Id=app;Password=fake")
    ).toBe(true);
  });

  it("does not flag plain safe identifiers", () => {
    expect(isSuspiciousSecretValue("conn_demo_001")).toBe(false);
    expect(isSuspiciousSecretValue("tenant_demo_001")).toBe(false);
    expect(isSuspiciousSecretValue("last_7_days")).toBe(false);
  });
});

describe("isSuspiciousCredentialRef", () => {
  it("treats a secret-looking value as an unsafe credentialRef", () => {
    expect(isSuspiciousCredentialRef("Bearer fake-token-1234567890")).toBe(true);
    expect(isSuspiciousCredentialRef("password=fake")).toBe(true);
  });

  it("flags a ref that merely mentions a credential keyword", () => {
    expect(isSuspiciousCredentialRef("the-api-key-for-prod")).toBe(true);
    expect(isSuspiciousCredentialRef("a private-key reference")).toBe(true);
    expect(isSuspiciousCredentialRef("contains a token here")).toBe(true);
  });

  it("accepts an opaque credential reference handle", () => {
    expect(isSuspiciousCredentialRef("cred_demo_001")).toBe(false);
    expect(isSuspiciousCredentialRef("credential-ref-abc")).toBe(false);
  });
});

describe("isSuspiciousConnectionId", () => {
  it("flags a raw connection string passed as a connectionId", () => {
    expect(isSuspiciousConnectionId("Server=demo;Database=x;Password=fake-token-123")).toBe(true);
    expect(isSuspiciousConnectionId("postgres://user:fake-token-123@host/db")).toBe(true);
  });

  it("flags connection-string fragments without a full URI", () => {
    expect(isSuspiciousConnectionId("data source=db;trusted_connection=true")).toBe(true);
    expect(isSuspiciousConnectionId("database=delfos")).toBe(true);
  });

  it("accepts an opaque connection identifier handle", () => {
    expect(isSuspiciousConnectionId("conn_demo_001")).toBe(false);
    expect(isSuspiciousConnectionId("connection-handle-42")).toBe(false);
  });
});

describe("findForbiddenFields", () => {
  it("reports the JSON path and field name for each forbidden key", () => {
    const findings = findForbiddenFields({
      tenantId: "tenant_demo_001",
      credentials: { password: "fake-token-123" }
    });

    expect(findings).toEqual([{ path: "$.credentials.password", field: "password" }]);
  });

  it("walks arrays and nested structures while reporting indexed paths", () => {
    const findings = findForbiddenFields({
      items: [{ safe: true }, { token: "fake-token-123" }]
    });

    expect(findings).toEqual([{ path: "$.items[1].token", field: "token" }]);
  });

  it("honours a custom base path", () => {
    const findings = findForbiddenFields({ apiKey: "fake-token-123" }, "$.command");

    expect(findings).toEqual([{ path: "$.command.apiKey", field: "apiKey" }]);
  });

  it("does not recurse into the value of a forbidden field", () => {
    const findings = findForbiddenFields({
      secret: { token: "fake-token-123" }
    });

    expect(findings).toEqual([{ path: "$.secret", field: "secret" }]);
  });

  it("returns no findings for fully safe declarative input", () => {
    expect(
      findForbiddenFields({
        tenantId: "tenant_demo_001",
        connectionId: "conn_demo_001",
        credentialRef: "cred_demo_001",
        metadata: { domain: "sales", nested: { period: "today" } }
      })
    ).toEqual([]);
  });

  it("does not loop forever on a circular structure", () => {
    const circular: Record<string, unknown> = { safe: true };
    circular.self = circular;

    expect(findForbiddenFields(circular)).toEqual([]);
  });

  it("returns no findings for non-object primitives", () => {
    expect(findForbiddenFields(null)).toEqual([]);
    expect(findForbiddenFields("password=fake")).toEqual([]);
    expect(findForbiddenFields(42)).toEqual([]);
  });
});
