export const CONNECTOR_EXECUTION_MODES = [
  "dry_run",
  "demo",
  "preview",
  "execute",
  "export"
] as const;

export type ConnectorExecutionMode = (typeof CONNECTOR_EXECUTION_MODES)[number];

const connectorExecutionModeSet = new Set<string>(CONNECTOR_EXECUTION_MODES);

export function isConnectorExecutionMode(value: unknown): value is ConnectorExecutionMode {
  return typeof value === "string" && connectorExecutionModeSet.has(value);
}
