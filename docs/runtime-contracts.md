# Runtime Contracts

> Status: contrato conceitual futuro.
> Escopo: modelos, campos seguros, capabilities, modos, estados e envelopes sanitizados para o
> futuro `delfos-connectors`.
> Nao implementa codigo, endpoint, fila, worker ou execucao real.

## 1. Principios do contrato

- `tenantId` e obrigatorio e representa boundary de isolamento.
- `executionRequestId` e obrigatorio e vincula o comando ao runtime foundation da API.
- `requestId` e `correlationId` sao obrigatorios para rastreabilidade.
- `credentialRef` nao e secret.
- `connectionId` nao e connection string.
- `capability` e obrigatoria e deve ser autorizada antes da execucao.
- `mode` e obrigatorio e define intencao operacional.
- `safeParameters` contem apenas parametros declarativos e sanitizados.
- todo resultado, erro, evento e log retorna em envelope sanitizado.

## 2. ConnectorExecutionCommand

Envelope futuro emitido pelo `delfos-api` para o `delfos-connectors`.

Campos conceituais:

- `executionRequestId`;
- `tenantId`;
- `actorId`;
- `actorRole`;
- `connectionId`;
- `credentialRef`;
- `datasetId`;
- `fieldMappingId`;
- `queryDefinitionId`;
- `dashboardDefinitionId`;
- `reportDefinitionId`;
- `sourceType`;
- `capability`;
- `mode`;
- `requestedAt`;
- `requestId`;
- `correlationId`;
- `safeParameters`;
- `schemaMappingVersion`;
- `maxRows`;
- `timeoutMs`;
- `previewLimit`;
- `metadata`.

Campos livres com secrets, headers sensiveis, payload bruto, SQL com valores ou connection string
bruta nao fazem parte do comando.

## 3. ConnectorExecutionContext

Contexto de execucao montado a partir do comando validado.

Campos conceituais:

- `tenantScope`;
- `sourceScope`;
- `capability`;
- `mode`;
- `requestId`;
- `correlationId`;
- `limits`;
- `safeMetadata`;
- `requestedAt`.

O contexto nunca deve viver em variavel global mutavel. Ele deve ser passado explicitamente para
cada etapa da execucao futura.

## 4. ConnectorTenantScope

Representa o isolamento logico minimo.

Campos:

- `tenantId`;
- `actorId`;
- `actorRole`;
- `executionRequestId`;
- `requestId`;
- `correlationId`.

Qualquer ausencia deve bloquear o comando.

## 5. ConnectorSourceScope

Representa a fonte especifica dentro do tenant.

Campos:

- `tenantId`;
- `connectionId`;
- `credentialRef`;
- `sourceType`;
- `datasetId`;
- `fieldMappingId`;
- `schemaMappingVersion`.

O `delfos-connectors` nao deve inferir fonte por estado global, ultimo request ou connection
singleton.

## 6. ConnectorCapability

Capabilities futuras permitidas por contrato:

- `test_connection`;
- `inspect_schema`;
- `preview_dataset`;
- `execute_query_preview`;
- `generate_report_preview`;
- `export_report`;
- `refresh_dashboard_data`;
- `validate_mapping`;
- `estimate_query_cost`.

Capabilities nao listadas devem ser rejeitadas como `not_supported` ate passarem por decisao e
documentacao.

## 7. ConnectorExecutionMode

Modos futuros:

- `dry_run`;
- `demo`;
- `preview`;
- `execute`;
- `export`.

`dry_run` e `demo` continuam foundation na API/Web nesta fase. Eles nao significam execucao real
no connectors.

## 8. ConnectorExecutionResult

Envelope futuro para sucesso ou resultado parcial seguro.

Campos conceituais:

- `tenantId`;
- `executionRequestId`;
- `status`;
- `capability`;
- `mode`;
- `requestId`;
- `correlationId`;
- `startedAt`;
- `completedAt`;
- `durationMs`;
- `safeMetadata`;
- `dataPreview`, quando aplicavel;
- `schemaInspection`, quando aplicavel;
- `events`, quando aplicavel;
- `warnings`.

Resultados devem respeitar `maxRows`, `previewLimit`, `timeoutMs`, masking e tenant/source scope.

## 9. ConnectorExecutionError

Envelope obrigatorio para falhas sanitizadas.

Campos:

- `code`;
- `safeMessage`;
- `category`;
- `retryable`;
- `tenantId`;
- `executionRequestId`;
- `correlationId`;
- `occurredAt`;
- `safeMetadata`.

Nao incluir stack trace bruto, erro original bruto, SQL com valores, headers, tokens, connection
string ou payload externo completo.

## 10. ConnectorExecutionEvent

Evento seguro emitido durante a execucao futura.

Campos:

- `tenantId`;
- `executionRequestId`;
- `eventType`;
- `status`;
- `capability`;
- `mode`;
- `requestId`;
- `correlationId`;
- `occurredAt`;
- `safeMessage`;
- `safeMetadata`.

Eventos devem ser metadata-only sempre que possivel.

## 11. ConnectorSafeMetadata

Metadados seguros permitidos:

- contadores;
- duracao;
- capability;
- mode;
- sourceType;
- schemaMappingVersion;
- limites aplicados;
- flags booleanas;
- codigos de warning/blocker.

Metadados nao podem conter secrets, headers sensiveis, payload completo, dados pessoais
desnecessarios ou dados de outro tenant.

## 12. ConnectorDataPreview

Preview futuro limitado e mascarado.

Campos:

- `columns`;
- `rows`;
- `rowCount`;
- `previewLimit`;
- `masked`;
- `schemaMappingVersion`;
- `safeMetadata`.

`rows` deve ser pequeno, limitado, tenant-scoped e sanitizado. Dataset completo sem paginacao ou
limite e proibido.

## 13. ConnectorSchemaInspectionResult

Resultado futuro de discovery controlado.

Campos:

- `tenantId`;
- `executionRequestId`;
- `connectionId`;
- `sourceType`;
- `schemaMappingVersion`;
- `objects`;
- `fields`;
- `warnings`;
- `blockers`;
- `safeMetadata`.

Discovery deve priorizar metadados. Amostras, quando aprovadas futuramente, devem ser pequenas,
limitadas, mascaradas e nunca persistidas como payload bruto.

## 14. ConnectorSanitizedLogEvent

Evento de log seguro.

Campos:

- `tenantId`;
- `executionRequestId`;
- `requestId`;
- `correlationId`;
- `level`;
- `event`;
- `message`;
- `occurredAt`;
- `safeMetadata`.

Logs nao devem conter segredo, payload externo completo, stack trace bruto ou erro bruto.

## 15. Estados possiveis

- `created`;
- `queued`;
- `accepted`;
- `running`;
- `blocked`;
- `completed`;
- `completed_demo`;
- `failed`;
- `cancelled`;
- `expired`;
- `not_supported`.

Nem todos os estados precisam existir na implementation atual. Estados novos devem ser integrados
a timeline e auditoria com payload sanitizado.

## 16. Exemplo conceitual seguro

```json
{
  "executionRequestId": "exec_req_demo_001",
  "tenantId": "tenant_demo_001",
  "actorId": "actor_demo_001",
  "actorRole": "operator",
  "connectionId": "conn_demo_001",
  "credentialRef": "cred_demo_001",
  "datasetId": "dataset_demo_001",
  "queryDefinitionId": "query_demo_001",
  "sourceType": "postgresql",
  "capability": "preview_dataset",
  "mode": "preview",
  "requestedAt": "2026-05-03T12:00:00.000Z",
  "requestId": "req_demo_001",
  "correlationId": "corr_demo_001",
  "safeParameters": {
    "logicalPeriod": "last_7_days"
  },
  "schemaMappingVersion": "mapping_v1",
  "maxRows": 100,
  "timeoutMs": 5000,
  "previewLimit": 20,
  "metadata": {
    "domain": "sales"
  }
}
```

Este exemplo e ficticio e nao contem segredo, connection string, header sensivel ou payload de
cliente.
