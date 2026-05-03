export interface ConnectorTenantScope {
  readonly tenantId: string;
  readonly actorId?: string;
  readonly actorRole?: string;
  readonly executionRequestId: string;
  readonly requestId: string;
  readonly correlationId: string;
}
