/**
 * SSRF guard for real outbound connector calls (ADR-0040). The target base URL
 * comes from client configuration, so it must be validated before any request:
 * https only, and no private / loopback / link-local / reserved / metadata
 * destinations. Pure + synchronous so it is exhaustively testable.
 *
 * Note: hostnames that resolve via DNS are not re-resolved here (DNS rebinding
 * is out of scope for this first increment); literal private/reserved IPs and
 * loopback names are blocked.
 */
export class UnsafeOutboundUrlError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "UnsafeOutboundUrlError";
  }
}

export function assertSafeOutboundUrl(rawUrl: string): URL {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new UnsafeOutboundUrlError("invalid_url");
  }

  if (url.protocol !== "https:") {
    throw new UnsafeOutboundUrlError("non_https");
  }

  if (isBlockedHost(url.hostname)) {
    throw new UnsafeOutboundUrlError("blocked_host");
  }

  return url;
}

function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[/, "").replace(/\]$/, "");

  if (host === "" || host === "localhost" || host.endsWith(".localhost")) {
    return true;
  }
  if (isIpv4(host)) {
    return isBlockedIpv4(host);
  }
  if (host.includes(":")) {
    return isBlockedIpv6(host);
  }

  return false;
}

function isIpv4(host: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
}

function isBlockedIpv4(host: string): boolean {
  const parts = host.split(".");
  if (parts.length !== 4) {
    return true;
  }
  const octets = parts.map((part) => Number(part));
  if (octets.some((value) => !Number.isInteger(value) || value < 0 || value > 255)) {
    return true;
  }

  const a = octets[0] ?? 0;
  const b = octets[1] ?? 0;

  if (a === 0 || a === 10 || a === 127) {
    return true;
  }
  if (a === 169 && b === 254) {
    return true; // link-local + cloud metadata (169.254.169.254)
  }
  if (a === 172 && b >= 16 && b <= 31) {
    return true;
  }
  if (a === 192 && b === 168) {
    return true;
  }
  if (a === 100 && b >= 64 && b <= 127) {
    return true; // CGNAT
  }

  return false;
}

function isBlockedIpv6(host: string): boolean {
  const h = host.toLowerCase();

  if (h === "::" || h === "::1") {
    return true;
  }
  if (h.startsWith("fe8") || h.startsWith("fe9") || h.startsWith("fea") || h.startsWith("feb")) {
    return true; // fe80::/10 link-local
  }
  if (h.startsWith("fc") || h.startsWith("fd")) {
    return true; // fc00::/7 unique local
  }

  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(h);
  if (mapped) {
    const embedded = mapped[1];
    if (embedded) {
      return isBlockedIpv4(embedded);
    }
  }

  return false;
}
