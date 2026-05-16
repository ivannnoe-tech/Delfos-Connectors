# Roadmap

> Status: planejamento do repositorio `delfos-connectors`.
> Escopo: fases documentais e tecnicas de connectors.
> Roadmap geral do produto e fases do Delfos: ver `delfos-api/docs/roadmap.md`.
> Definicao formal de Fase 1 e Fase 2: ver `delfos-api/docs/adr/adr-0024-phase-1-and-phase-2-definition.md`.

## Estado atual

Implementado nos repos existentes:

- `delfos-api`: foundation administrativa/declarativa com tenants, users, connections,
  credentials, datasets, field-mappings, query-definitions, dashboard-definitions,
  report-definitions, runtime/execution-requests e planejamento documental da futura bridge
  `ExecutionRequest -> ConnectorExecutionCommand`, incluindo o Bridge Resolver Design em
  `docs/runtime-connectors-bridge-resolver-design.md` no repositorio da API;
- `delfos-web`: foundation visual para Connections, Credentials, Field Mappings, Datasets,
  Queries, Dashboards, Widgets, Reports, Runtime Monitor, dry-run, demo execute e timeline;
- `delfos-connectors`: foundation documental de contratos, fronteiras, seguranca e isolamento,
  com Skeleton Foundation TypeScript para contratos, sanitizacao, validacao, testes unitarios e
  fake adapter deterministico.

Tambem ja existe hardening de UX/safety para dry-run, demo execute, timeline, blockers,
warnings, checks e estados foundation no `delfos-web`.

CI valida Markdown, links relativos, `npm ci`, `format:check`, lint, testes unitarios e build.

## Nao implementado

- conector real;
- worker real;
- fila real;
- cache real;
- scheduler real;
- local agent;
- teste real de conexao;
- discovery real de schema;
- execucao real de SQL/API externa;
- export real pelo connectors;
- descriptografia real de credenciais no fluxo connectors;
- acesso a banco, API, arquivo ou fonte de cliente.

## Fase concluida

### Delfos Connectors Documentation Organization

Objetivo:

- manter a documentacao de connectors dentro de um repositorio versionavel;
- consolidar ADR-0013 em `docs/adr`;
- revisar consistencia com ADR-0008 a ADR-0012 e docs canonicos de API/Web;
- deixar explicito que tudo segue foundation/documentacao.

## Fase atual

### Delfos Connectors Skeleton Foundation

Status: concluida quando `format:check`, lint, testes, build, `git diff --check` e verificacoes de
escopo passarem.

Esta fase criou:

- `package.json`;
- `tsconfig`;
- ESLint, Prettier e Vitest;
- `src/`;
- contratos TypeScript;
- testes unitarios de contratos/sanitizacao;
- fake connector adapter.

A Skeleton Foundation nao cria conector real, worker real, fila real, cache real, scheduler real,
local agent real, SQL/API externa real, export real ou acesso a fonte de cliente.

### Runtime Connectors Bridge Planning

Status: documentado no `delfos-api` em `docs/runtime-connectors-bridge-plan.md` e ADR-0015
proposta.

Esta fase registra como a API podera futuramente montar um `ConnectorExecutionCommand` seguro a
partir de uma execution request. Ela nao implementa bridge real, nao chama connectors, nao cria
transporte, nao cria worker/fila/cache/scheduler/local agent e nao autoriza conector real.

### Runtime Connectors Bridge Resolver Design

Status: documentado no `delfos-api` em
`docs/runtime-connectors-bridge-resolver-design.md`.

Esta fase detalha interfaces internas futuras, responsabilidades, fluxo de preparo, matriz de
testes, estrategia source-agnostic, riscos e mitigacoes para transformar uma `ExecutionRequest` em
um command shape seguro. O `delfos-connectors` continua sem execucao real, endpoint, worker, fila,
cache, scheduler, local agent, SQL/API externa, export real ou descriptografia real.

## Proxima fase planejada

Qualquer proxima fase deve manter conectores reais como trabalho futuro ate haver escopo explicito,
revisao de seguranca, decisao de transporte e alinhamento com `delfos-api` e `delfos-web`.

## Fases futuras possiveis

Qualquer fase futura deve ter escopo explicito, revisao de seguranca e testes antes de
implementacao:

- transformar contratos conceituais em DTOs internos;
- definir autenticacao e transporte entre `delfos-api` e `delfos-connectors`;
- desenhar fila/worker, se necessario;
- definir politica real de cache, se necessario;
- implementar capabilities uma a uma;
- definir local agent com protocolo proprio;
- implementar conectores reais somente depois de contratos, limites e auditoria.

## Guardrails permanentes

- `tenantId` e boundary obrigatorio.
- `credentialRef` nao e secret.
- `connectionId` nao e connection string.
- field mappings e datasets sao a camada correta de normalizacao.
- resultados, erros, logs e timeline devem ser sanitizados.
- nenhuma execucao real deve nascer no `delfos-web` ou diretamente em controller da API.
