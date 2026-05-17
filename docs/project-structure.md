# Project Structure

> Status: documento de organizacao do repositorio `delfos-connectors`.
> Escopo: estrutura versionavel da foundation documental e Skeleton Foundation TypeScript de
> connectors.

## Estrutura atual

```text
delfos-connectors/
|-- .github/
|   `-- workflows/
|       `-- ci.yml
|-- .gitignore
|-- .prettierrc
|-- README.md
|-- eslint.config.mjs
|-- package.json
|-- package-lock.json
|-- tsconfig.json
|-- docs/
|   |-- adr/
|   |   |-- ADR-0013-connectors-boundary-and-multitenant-runtime-contract.md
|   |   `-- README.md
|   |-- README.md
|   |-- connectors-foundation.md
|   |-- multitenancy-and-isolation.md
|   |-- project-structure.md
|   |-- roadmap.md
|   |-- runtime-contracts.md
|   `-- security-boundaries.md
|-- src/
|   |-- contracts/
|   |-- runtime/
|   |-- security/
|   `-- index.ts
`-- test/
    |-- contracts/
    |-- runtime/
    `-- security/
```

Esta estrutura agora inclui Skeleton Foundation TypeScript. O codigo em `src/` e limitado a
contratos, validacao, sanitizacao e fake adapter deterministico. Nao ha worker, fila, cache,
scheduler, driver, local agent, servidor HTTP, NestJS app ou conector real nesta fase.

## Relacao com o staging local

A raiz local `D:\Delfos_Analytics_Project` nao e repositorio Git. Os repositorios versionaveis
conhecidos sao:

- `delfos-api`;
- `delfos-web`;
- `delfos-connectors`.

Por isso, documentacao especifica de connectors deve viver neste repositorio, nao em arquivos
soltos na raiz local.

## Responsabilidades dos repositorios

### delfos-api

Backend NestJS da foundation administrativa/declarativa. Registra tenants, users, connections,
credentials, datasets, field-mappings, query-definitions, dashboard-definitions,
report-definitions e runtime/execution-requests foundation.

Nao deve executar conector real, SQL real, API externa, worker, fila, cache ou scheduler nesta
fase.

### delfos-web

Frontend Flutter Web da foundation visual. Exibe Connections, Credentials, Field Mappings,
Datasets, Queries, Dashboards, Widgets, Reports, Runtime Monitor, dry-run, demo execute e
timeline.

Nao deve acessar fonte de cliente diretamente, receber secret bruto ou executar conector.

### delfos-connectors

Repositorio de governanca, contratos conceituais e Skeleton Foundation TypeScript para uma fase
futura de connectors.

Contem:

- contratos runtime/connectors futuros;
- tipos TypeScript internos para envelopes seguros;
- helpers puros de sanitizacao e validacao;
- fake adapter deterministico para testes/foundation;
- isolamento multitenant;
- security boundaries;
- responsabilidades por componente;
- anti-patterns;
- fora de escopo;
- ADRs transversais de connectors.

## Convencoes

- Docs em PT-BR.
- Codigo futuro em ingles.
- Exemplos sempre ficticios e seguros.
- Sem secrets, connection strings reais, tokens, headers sensiveis ou payload operacional de
  cliente.
- Links entre documentos devem ser relativos.
- ADRs deste repositorio usam prefixo `ADR-` maiusculo, como
  `ADR-0013-connectors-boundary-and-multitenant-runtime-contract.md`.
- O repositorio `delfos-api` usa `adr-` minusculo por convencao historica propria.
- Nao renomear ADR-0013 nesta fase; padronizar nomenclatura deve ser avaliado em fase futura.
- `src/` nao deve acessar rede, banco, arquivo externo operacional, secret real ou fonte de
  cliente.
- Novas implementacoes reais devem respeitar os documentos canonicos de `delfos-api` e
  `delfos-web`.
