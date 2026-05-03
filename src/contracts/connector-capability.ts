export const CONNECTOR_CAPABILITIES = [
  "test_connection",
  "inspect_schema",
  "preview_dataset",
  "execute_query_preview",
  "generate_report_preview",
  "export_report",
  "refresh_dashboard_data",
  "validate_mapping",
  "estimate_query_cost"
] as const;

export type ConnectorCapability = (typeof CONNECTOR_CAPABILITIES)[number];

const connectorCapabilitySet = new Set<string>(CONNECTOR_CAPABILITIES);

export function isConnectorCapability(value: unknown): value is ConnectorCapability {
  return typeof value === "string" && connectorCapabilitySet.has(value);
}
