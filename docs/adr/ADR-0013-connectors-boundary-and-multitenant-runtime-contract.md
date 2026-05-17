# ADR-0013 - Connectors boundary and multitenant runtime contract

- **Status**: Accepted
- **Data**: 2026-05-03
- **Autores**: Equipe Delfos Analytics
- **Repositório**: delfos-connectors
- **Fase impactada**: Delfos Connectors Foundation e fases futuras de execução real
- **Implementação**: documentação, contratos TypeScript, sanitização, validação e fake
  adapter determinístico; sem execução real

> Nota de status - 2026-05-03: apos a Skeleton Foundation, o repositorio contem contratos
> TypeScript, sanitizacao, validacao e fake adapter. Esta decisao continua nao autorizando
> execucao real, conector real, worker, fila, cache, scheduler, local agent, SQL/API externa ou
> descriptografia real de credenciais.

---

## Contexto

O Delfos Analytics possui uma foundation administrativa/declarativa no `delfos-api` e uma
foundation web no `delfos-web`. Ja existem tenants, users, connections, credentials,
field-mappings, datasets, query-definitions, dashboard-definitions, report-definitions,
execution-preview demo e runtime execution requests foundation.

As ADR-0008 a ADR-0012 definem que conectores reais, local agent, storage analitico, filas,
cache, workers e execucao real pertencem a fases futuras e nao devem ser introduzidos sem decisao
explicita. Ao mesmo tempo, o projeto precisa preparar a fronteira do futuro `delfos-connectors`
para evitar que a implementacao real nasca acoplada a controllers da API, ao frontend, a SQL
fisico de dashboards ou a payloads inseguros.

Tambem e necessario registrar uma regra central: o Delfos deve atender varias empresas/tenants e
varias fontes por tenant sem misturar dados, metadados, credenciais, logs, eventos, resultados,
erros, caches ou execucoes.

## Decisao

Criar a foundation documental e tecnica inicial do `delfos-connectors` como repositorio separado,
sem implementacao real de execucao.

O futuro `delfos-connectors` recebera apenas um command envelope seguro emitido pelo
`delfos-api`. Esse envelope deve conter `tenantId`, `executionRequestId`, `requestId`,
`correlationId`, capability, mode e referencias declarativas seguras. `credentialRef` nao e
secret e `connectionId` nao e connection string.

Toda execucao futura deve:

- validar `tenantId`;
- validar `executionRequestId`;
- validar capability autorizada;
- validar source scope;
- aplicar limites de linhas, tempo, preview e concorrencia;
- respeitar dataset, field mappings e query/dashboard/report definitions;
- retornar resultado, erro, evento e log somente em envelope sanitizado;
- impedir reaproveitamento cross-tenant de conexao, cache, estado ou resultado.

## Responsabilidades

### delfos-api

- registra intencao de execucao;
- valida `tenantId`;
- valida `actorId` e `actorRole`;
- valida readiness declarativa;
- resolve referencias seguras sem expor segredo bruto;
- emite, futuramente, command envelope seguro para connectors;
- registra runtime events;
- registra auditoria segura;
- nunca expoe secret bruto;
- nunca mistura dados entre tenants.

### delfos-web

- exibe estado;
- exibe dry-run;
- exibe demo execute;
- exibe timeline;
- exibe erros sanitizados;
- nunca executa conector;
- nunca recebe secret bruto;
- nunca acessa fonte direta do cliente.

### delfos-connectors futuro

- executara comandos controlados apenas em fase futura aprovada;
- recebera apenas command envelope seguro;
- validara `tenantId`, `executionRequestId`, `requestId`, `correlationId` e capability;
- aplicara `timeoutMs`, `maxRows`, `previewLimit`, masking e limites de concorrencia;
- retornara apenas resultado sanitizado;
- separara contexto por tenant e fonte;
- produzira eventos seguros;
- nunca logara secrets;
- nunca retornara stack trace bruto;
- nunca compartilhara conexao, cache ou estado entre tenants sem chave de isolamento.

### Local agent futuro

O local agent sera fase posterior para fontes on-premise. Ele nao deve ser implementado agora.
Antes de existir, precisara de politica propria de autenticacao, autorizacao, tunnel/bridge,
rotacao, revogacao, atualizacao, observabilidade e isolamento.

## Contrato runtime/connectors

Modelos conceituais aprovados:

- `ConnectorExecutionCommand`;
- `ConnectorExecutionContext`;
- `ConnectorTenantScope`;
- `ConnectorSourceScope`;
- `ConnectorCapability`;
- `ConnectorExecutionMode`;
- `ConnectorExecutionResult`;
- `ConnectorExecutionError`;
- `ConnectorExecutionEvent`;
- `ConnectorSafeMetadata`;
- `ConnectorDataPreview`;
- `ConnectorSchemaInspectionResult`;
- `ConnectorSanitizedLogEvent`.

Eles sao contratos TypeScript internos nesta fase e nao criam endpoint, fila, worker ou execucao
real.

## Campos obrigatorios

Todo comando futuro deve conter:

- `executionRequestId`;
- `tenantId`;
- `actorId`;
- `actorRole`;
- `capability`;
- `mode`;
- `requestedAt`;
- `requestId`;
- `correlationId`;
- `safeParameters`, quando houver parametros;
- `maxRows`, `timeoutMs` e `previewLimit`, quando a capability puder retornar dados.

Campos de escopo de fonte devem ser obrigatorios quando a capability depender de fonte externa:

- `connectionId`;
- `credentialRef`;
- `sourceType`;
- `datasetId`, `fieldMappingId`, `queryDefinitionId`, `dashboardDefinitionId` ou
  `reportDefinitionId`, conforme o fluxo;
- `schemaMappingVersion`, quando aplicavel.

## Campos proibidos

Campos proibidos em payloads livres, logs, timeline, erros e resultados:

- `password`;
- `token`;
- `accessToken`;
- `refreshToken`;
- `secret`;
- `clientSecret`;
- `privateKey`;
- apiKey bruta;
- connection string bruta;
- headers sensiveis;
- cookies;
- stack trace bruto;
- `error.toString()` bruto;
- payload completo de fonte externa sem sanitizacao;
- dados pessoais desnecessarios;
- dados de outro tenant;
- qualquer credencial descriptografada.

## Capabilities, modos e estados futuros

Capabilities futuras:

- `test_connection`;
- `inspect_schema`;
- `preview_dataset`;
- `execute_query_preview`;
- `generate_report_preview`;
- `export_report`;
- `refresh_dashboard_data`;
- `validate_mapping`;
- `estimate_query_cost`.

Modos futuros:

- `dry_run`;
- `demo`;
- `preview`;
- `execute`;
- `export`.

Estados possiveis:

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

Nem todos precisam estar implementados agora.

## Relacao com dry-run e demo execute atuais

`dry_run` e `demo` ja existem como foundation no `delfos-api` e no `delfos-web`.

Eles continuam administrativos e declarativos:

- nao executam conector real;
- nao executam SQL;
- nao chamam API externa;
- nao acessam fonte de cliente;
- nao criam fila, worker, cache ou scheduler;
- nao descriptografam credencial real;
- nao geram export real.

O futuro `delfos-connectors` nao deve reinterpretar esses fluxos como execucao real sem nova fase
aprovada.

## Isolamento multitenant

`tenantId` e boundary obrigatorio. Nenhuma busca, comando, resultado, evento, log, cache, fila ou
metrica futura deve operar sem tenant scope.

O isolamento minimo de fonte combina:

- `tenantId`;
- `connectionId`;
- `credentialRef`;
- `sourceType`;
- `capability`;
- `schemaMappingVersion`, quando aplicavel.

Sao proibidos fallback sem `tenantId`, execucao cross-tenant implicita, variavel global de tenant
atual e singleton de conexao externa que ignore tenant/source scope.

## Suporte a schemas diferentes

O Delfos nao assumira que todos os clientes possuem as mesmas tabelas, campos, nomes, tipos,
regras, schemas, granularidade ou formatos.

A cadeia correta de normalizacao e:

```text
connection
  -> credentialRef
  -> field mappings / De-Para
  -> dataset
  -> query definition
  -> dashboard/report definition
  -> runtime command derivado da cadeia declarativa
```

Dashboards, widgets e relatorios nao devem conhecer nomes fisicos de fonte sem passar por dataset
e mapping.

## Fronteiras de seguranca

- `credentialRef` nao e secret.
- `connectionId` nao e connection string.
- todo resultado deve ser sanitizado;
- todo erro deve usar `code`, `safeMessage`, `category`, `retryable`, `tenantId`,
  `executionRequestId`, `correlationId`, `occurredAt` e `safeMetadata`;
- logs devem ser metadata-only sempre que possivel;
- timeline nao deve conter segredo, payload bruto, stack trace ou erro bruto;
- cache futuro deve ser chaveado por tenant/source/capability/parameters hash;
- fila futura deve transportar `tenantId` no envelope e dead-letter sanitizada.

## Anti-patterns proibidos

- executar fonte externa direto pelo `delfos-web`;
- executar fonte externa direto em controller da API;
- usar `tenantId` apenas como filtro opcional;
- usar variavel global para tenant atual;
- compartilhar conexao externa entre tenants sem escopo;
- logar payload completo;
- logar secret;
- retornar stack trace;
- usar `error.toString()` bruto;
- criar conector real antes de contrato e revisao de seguranca;
- acoplar SQL fisico aos dashboards sem dataset/mapping;
- criar exportacao real antes de politica de limite e seguranca.

## Alternativas consideradas

- **Executar conectores no `delfos-api`** - rejeitada porque mistura contrato/orquestracao com
  execucao externa, aumenta risco operacional e contraria ADR-0008.
- **Permitir acesso direto do `delfos-web` a fontes** - rejeitada porque expoe credenciais,
  quebra governanca e impede isolamento server-side.
- **Criar conector real nesta fase** - rejeitada porque o objetivo atual e foundation documental e
  Skeleton Foundation TypeScript, sem executar SQL, API externa, worker, fila, cache ou credencial
  real.
- **Usar `tenantId` como filtro opcional** - rejeitada porque tenant e fronteira de isolamento,
  nao conveniencia de consulta.

## Consequencias

### Positivas

- Mantem a API focada em contratos, readiness, auditoria e orquestracao.
- Evita execucao real antes de contrato e revisao de seguranca.
- Define isolamento multitenant antes de cache, fila, workers ou drivers.
- Preserva o fluxo declarativo por datasets, field mappings e definitions.
- Reduz risco de vazamento de secrets, stack traces, payload bruto e dados cross-tenant.

### Trade-offs

- Adia a implementacao real de conectores.
- Exige disciplina para manter docs e contratos conceituais alinhados a futuras implementacoes.
- Fases futuras precisarao transformar estes modelos em DTOs, schemas, testes e observabilidade.

### Neutras

- Esta ADR nao altera contratos HTTP existentes.
- Esta ADR nao muda `delfos-api` nem `delfos-web`.
- Esta ADR cria apenas base documental e Skeleton Foundation TypeScript para uma fase posterior.

## Fora de escopo

Esta ADR nao autoriza nem implementa:

- conector SQL Server real;
- conector PostgreSQL real;
- conector MySQL real;
- conector MongoDB real;
- conector REST real;
- local agent;
- filas;
- workers;
- cache;
- scheduler;
- execucao real;
- export real;
- descriptografia real de credenciais no fluxo connectors;
- tunnel/on-premise;
- alteracao de contratos existentes.

## Referencias

- [Connectors Foundation](../connectors-foundation.md)
- [Multitenancy and Isolation](../multitenancy-and-isolation.md)
- [Security Boundaries](../security-boundaries.md)
- [Runtime Contracts](../runtime-contracts.md)
- [Roadmap](../roadmap.md)
- `delfos-api/docs/data-access-policy.md`
- `delfos-api/docs/api-foundation-contracts.md`
- `delfos-api/docs/foundation-data-catalog.md`
- `delfos-api/docs/foundation-credentials-and-security.md`
- `delfos-api/docs/external-source-configuration-flow.md`
- `delfos-api/docs/operations-runbook.md`
- `delfos-web/docs/web-foundation-checkpoint.md`
- ADR-0008
- ADR-0009
- ADR-0010
- ADR-0011
- ADR-0012
