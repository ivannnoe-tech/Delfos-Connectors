# Roadmap

> Status: planejamento do repositorio `delfos-connectors`.
> Escopo: fases documentais e tecnicas de connectors.

## Estado atual

Implementado nos repos existentes:

- `delfos-api`: foundation administrativa/declarativa com tenants, users, connections,
  credentials, datasets, field-mappings, query-definitions, dashboard-definitions,
  report-definitions e runtime/execution-requests;
- `delfos-web`: foundation visual para Connections, Credentials, Field Mappings, Datasets,
  Queries, Dashboards, Widgets, Reports, Runtime Monitor, dry-run, demo execute e timeline;
- `delfos-connectors`: foundation documental de contratos, fronteiras, seguranca e isolamento.

Tambem ja existe hardening de UX/safety para dry-run, demo execute, timeline, blockers,
warnings, checks e estados foundation no `delfos-web`.

CI minimo ja esta configurado neste repositorio para validar Markdown e links relativos. Na
Skeleton Foundation, quando `package.json` existir, o pipeline podera evoluir para
format:check, lint, test e build.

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

## Fase atual

### Delfos Connectors Documentation Organization

Objetivo:

- manter a documentacao de connectors dentro de um repositorio versionavel;
- consolidar ADR-0013 em `docs/adr`;
- revisar consistencia com ADR-0008 a ADR-0012 e docs canonicos de API/Web;
- deixar explicito que tudo segue foundation/documentacao.

## Proxima fase planejada

### Delfos Connectors Skeleton Foundation

Somente apos a organizacao documental, essa fase podera criar:

- `package.json`;
- `tsconfig`;
- ESLint, Prettier e Jest, se aplicavel;
- `src/`;
- contratos TypeScript;
- testes unitarios de contratos/sanitizacao;
- fake connector adapter.

A Skeleton Foundation ainda nao podera criar conector real, worker real, fila real, cache real,
scheduler real, local agent real, SQL/API externa real, export real ou acesso a fonte de cliente.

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
