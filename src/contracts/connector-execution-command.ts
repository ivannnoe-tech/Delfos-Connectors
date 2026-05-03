import type { ConnectorCapability } from "./connector-capability.js";
import type { ConnectorExecutionMode } from "./connector-execution-mode.js";
import type { ConnectorSafeMetadata } from "./connector-safe-metadata.js";

export interface ConnectorExecutionCommand {
  readonly executionRequestId: string;
  readonly tenantId: string;
  readonly actorId?: string;
  readonly actorRole?: string;
  readonly connectionId?: string;
  readonly credentialRef?: string;
  readonly datasetId?: string;
  readonly fieldMappingId?: string;
  readonly queryDefinitionId?: string;
  readonly dashboardDefinitionId?: string;
  readonly reportDefinitionId?: string;
  readonly sourceType?: string;
  readonly capability: ConnectorCapability;
  readonly mode: ConnectorExecutionMode;
  readonly requestedAt: string;
  readonly requestId: string;
  readonly correlationId: string;
  readonly safeParameters: ConnectorSafeMetadata;
  readonly schemaMappingVersion?: string;
  readonly maxRows?: number;
  readonly timeoutMs?: number;
  readonly previewLimit?: number;
  readonly metadata: ConnectorSafeMetadata;
}
