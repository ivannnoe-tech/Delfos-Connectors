import type { ConnectorCapability } from "./connector-capability.js";
import type { ConnectorExecutionMode } from "./connector-execution-mode.js";
import type { ConnectorSafeMetadata } from "./connector-safe-metadata.js";
import type { ConnectorSourceScope } from "./connector-source-scope.js";
import type { ConnectorTenantScope } from "./connector-tenant-scope.js";

export interface ConnectorExecutionLimits {
  readonly timeoutMs?: number;
  readonly maxRows?: number;
  readonly previewLimit?: number;
}

export interface ConnectorExecutionContext {
  readonly tenantScope: ConnectorTenantScope;
  readonly sourceScope: ConnectorSourceScope;
  readonly capability: ConnectorCapability;
  readonly mode: ConnectorExecutionMode;
  readonly requestId: string;
  readonly correlationId: string;
  readonly limits: ConnectorExecutionLimits;
  readonly safeMetadata: ConnectorSafeMetadata;
  readonly requestedAt: string;
}
