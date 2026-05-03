export type ConnectorSafePrimitive = string | number | boolean | null;

export type ConnectorSafeMetadataValue =
  | ConnectorSafePrimitive
  | ConnectorSafeMetadataValue[]
  | { readonly [key: string]: ConnectorSafeMetadataValue };

export type ConnectorSafeMetadata = Record<string, ConnectorSafeMetadataValue>;
