import { describe, expect, it } from "vitest";

import { UnsafeOutboundUrlError, assertSafeOutboundUrl } from "../../src/index.js";

describe("assertSafeOutboundUrl", () => {
  it("accepts a public https URL and returns the parsed URL", () => {
    const url = assertSafeOutboundUrl("https://api.customer.example/health");
    expect(url.protocol).toBe("https:");
    expect(url.hostname).toBe("api.customer.example");
  });

  it("rejects a non-https scheme", () => {
    expect(() => assertSafeOutboundUrl("http://api.customer.example")).toThrow(
      UnsafeOutboundUrlError
    );
  });

  it("rejects a malformed URL", () => {
    expect(() => assertSafeOutboundUrl("not a url")).toThrow(UnsafeOutboundUrlError);
  });

  it("rejects localhost and loopback", () => {
    expect(() => assertSafeOutboundUrl("https://localhost/health")).toThrow(UnsafeOutboundUrlError);
    expect(() => assertSafeOutboundUrl("https://127.0.0.1/health")).toThrow(UnsafeOutboundUrlError);
    expect(() => assertSafeOutboundUrl("https://[::1]/health")).toThrow(UnsafeOutboundUrlError);
  });

  it("rejects private IPv4 ranges", () => {
    expect(() => assertSafeOutboundUrl("https://10.0.0.5/x")).toThrow(UnsafeOutboundUrlError);
    expect(() => assertSafeOutboundUrl("https://172.16.0.1/x")).toThrow(UnsafeOutboundUrlError);
    expect(() => assertSafeOutboundUrl("https://192.168.1.10/x")).toThrow(UnsafeOutboundUrlError);
    expect(() => assertSafeOutboundUrl("https://0.0.0.0/x")).toThrow(UnsafeOutboundUrlError);
  });

  it("rejects the link-local cloud metadata address", () => {
    expect(() => assertSafeOutboundUrl("https://169.254.169.254/latest/meta-data")).toThrow(
      UnsafeOutboundUrlError
    );
  });

  it("rejects private/link-local IPv6", () => {
    expect(() => assertSafeOutboundUrl("https://[fd00::1]/x")).toThrow(UnsafeOutboundUrlError);
    expect(() => assertSafeOutboundUrl("https://[fe80::1]/x")).toThrow(UnsafeOutboundUrlError);
  });

  it("accepts a public IPv4 host", () => {
    const url = assertSafeOutboundUrl("https://203.0.113.10/health");
    expect(url.hostname).toBe("203.0.113.10");
  });
});
