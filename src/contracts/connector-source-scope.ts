export interface ConnectorSourceScope {
  readonly tenantId: string;
  readonly connectionId?: string;
  readonly credentialRef?: string;
  readonly sourceType?: string;
  readonly datasetId?: string;
  readonly fieldMappingId?: string;
  readonly schemaMappingVersion?: string;
}
