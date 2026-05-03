const FORBIDDEN_FIELD_NAMES = [
  "password",
  "token",
  "accessToken",
  "refreshToken",
  "secret",
  "clientSecret",
  "privateKey",
  "apiKey",
  "connectionString",
  "authorization",
  "cookie",
  "setCookie",
  "stack",
  "stackTrace",
  "rawError",
  "rawResponse",
  "rawPayload"
] as const;

const NORMALIZED_FORBIDDEN_FIELD_NAMES = new Set(FORBIDDEN_FIELD_NAMES.map(normalizeFieldName));

const FORBIDDEN_FIELD_FRAGMENTS = [
  "password",
  "token",
  "accesstoken",
  "refreshtoken",
  "secret",
  "clientsecret",
  "privatekey",
  "apikey",
  "bearertoken",
  "authorization",
  "cookie",
  "setcookie",
  "connectionstring",
  "rawerror",
  "rawresponse",
  "rawpayload",
  "stacktrace"
] as const;

const SUSPICIOUS_SECRET_VALUE_PATTERNS = [
  /\b(password|token|secret|private[_\s-]?key|api[_\s-]?key|client[_\s-]?secret)\b/iu,
  /\bpassword\s*[:=]/iu,
  /\b(access[_-]?token|refresh[_-]?token|api[_-]?key|private[_-]?key)\s*[:=]/iu,
  /\b(secret|client[_-]?secret)\s*[:=]/iu,
  /\b(bearer|basic)\s+[a-z0-9._~+/=-]{12,}/iu,
  /\bauthorization\s*[:=]/iu,
  /\bset-cookie\s*[:=]/iu,
  /\bcookie\s*[:=]/iu,
  /\b(raw[_-]?response|raw[_-]?payload)\s*[:=]/iu,
  /\b(server|data source|host|user id|uid)\s*=[^;]+;.*\b(password|pwd)\s*=/iu,
  /\b(postgres|postgresql|mysql|mongodb|sqlserver|mssql):\/\/\S+/iu
];

export interface ForbiddenFieldFinding {
  readonly path: string;
  readonly field: string;
}

export function normalizeFieldName(value: string): string {
  return value.replace(/[^a-z0-9]/giu, "").toLowerCase();
}

export function isForbiddenFieldName(value: string): boolean {
  const normalized = normalizeFieldName(value);
  return (
    NORMALIZED_FORBIDDEN_FIELD_NAMES.has(normalized) ||
    FORBIDDEN_FIELD_FRAGMENTS.some((fragment) => normalized.includes(fragment))
  );
}

export function isSuspiciousSecretValue(value: string): boolean {
  return SUSPICIOUS_SECRET_VALUE_PATTERNS.some((pattern) => pattern.test(value));
}

export function isSuspiciousCredentialRef(value: string): boolean {
  return (
    isSuspiciousSecretValue(value) ||
    /\b(password|token|secret|private[_-]?key|api[_-]?key|bearer|authorization)\b/iu.test(value)
  );
}

export function isSuspiciousConnectionId(value: string): boolean {
  return (
    isSuspiciousSecretValue(value) ||
    /\b(connection[_-]?string|server=|data source=|trusted_connection=|database=)\b/iu.test(value)
  );
}

export function findForbiddenFields(
  input: unknown,
  basePath = "$"
): readonly ForbiddenFieldFinding[] {
  const findings: ForbiddenFieldFinding[] = [];
  const seen = new WeakSet<object>();

  function visit(value: unknown, path: string): void {
    if (value === null || typeof value !== "object") {
      return;
    }

    if (seen.has(value)) {
      return;
    }
    seen.add(value);

    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, `${path}[${index}]`));
      return;
    }

    Object.entries(value as Record<string, unknown>).forEach(([key, nestedValue]) => {
      const nestedPath = `${path}.${key}`;
      if (isForbiddenFieldName(key)) {
        findings.push({ path: nestedPath, field: key });
        return;
      }
      visit(nestedValue, nestedPath);
    });
  }

  visit(input, basePath);
  return findings;
}
