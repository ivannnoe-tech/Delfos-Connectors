# delfos-connectors

Foundation documental e Skeleton Foundation TypeScript do futuro servico de conectores do
Delfos Analytics.

> Status: repositorio de governanca, contratos conceituais, isolamento e skeleton tecnico seguro.
> Nao contem conector real, worker, fila, cache, scheduler, local agent, driver de banco, chamada
> externa, execucao real de query ou descriptografia real de credenciais.

## Current State

Este repositorio registra a fronteira futura de runtime/connectors. Ele existe para manter as
decisoes versionadas fora da raiz local `D:\Delfos_Analytics_Project`, que nao e um repositorio
Git.

No estado atual do Delfos:

- `delfos-api` registra catalogos, referencias seguras, readiness, execution requests foundation,
  runtime events e auditoria segura;
- `delfos-web` exibe catalogos, builders declarativos, dry-run, demo execute e timeline
  foundation;
- `delfos-connectors` documenta contratos futuros e agora possui um Skeleton Foundation
  TypeScript com contratos, validacao, sanitizacao, testes unitarios e fake adapter deterministico;
- `credentialRef` e uma referencia segura, nunca o segredo;
- `connectionId` e uma referencia de configuracao, nunca uma connection string;
- `tenantId` e boundary obrigatorio, nao filtro opcional.

## TypeScript Skeleton Foundation

O skeleton atual inclui:

- contratos TypeScript internos para command, context, tenant/source scope, capability, mode,
  status, result, error, event, safe metadata, data preview, schema inspection e sanitized log;
- helpers puros de seguranca para detectar campos proibidos, sanitizar metadata, sanitizar erros
  e validar comandos seguros;
- wrapper de runtime `validateExecutionCommand`, que retorna resultado explicito sem lancar erro
  bruto para consumidores;
- `FakeConnectorAdapter`, apenas para foundation/testes, com resultado ficticio e deterministico.

O fake adapter e seguro e ficticio. Ele nao acessa rede, banco, arquivo, fonte de cliente, secret
real, provider de credenciais, worker, fila, cache, scheduler, local agent ou export real. Modos
`execute` e `export` continuam fora de escopo e retornam `not_supported`.

## Scripts

Requer Node.js 24.

```bash
npm install
npm run format:check
npm run lint
npm run test
npm run build
```

## Not Implemented Yet

- conector SQL Server, PostgreSQL, MySQL, MongoDB ou REST real;
- local agent;
- fila, worker, scheduler ou cache;
- teste real de conexao;
- discovery real de schema;
- sync, ingestao ou execucao real;
- export real de PDF, Excel ou CSV;
- chamada a API externa, banco, arquivo ou fonte de cliente;
- descriptografia real de credenciais no fluxo connectors.

## Documentation

- [Project Structure](./docs/project-structure.md)
- [Roadmap](./docs/roadmap.md)
- [Connectors Foundation](./docs/connectors-foundation.md)
- [Multitenancy and Isolation](./docs/multitenancy-and-isolation.md)
- [Security Boundaries](./docs/security-boundaries.md)
- [Runtime Contracts](./docs/runtime-contracts.md)
- [ADR-0013](./docs/adr/ADR-0013-connectors-boundary-and-multitenant-runtime-contract.md)

## Repository Governance

- Este repositorio deve versionar as decisoes e contratos de connectors.
- Documentos ficam em `docs/`; ADRs ficam em `docs/adr/`.
- Por historico do repositorio, ADRs de connectors usam prefixo `ADR-` maiusculo. O
  `delfos-api` usa `adr-` minusculo; padronizacao de nomenclatura fica para fase futura.
- Exemplos devem ser ficticios e seguros.
- Nao versionar tokens, passwords, secrets, private keys, connection strings, headers sensiveis,
  cookies, payload real de cliente ou dados de outro tenant.
- `package.json`, `src/`, testes e toolchain existem apenas para a Skeleton Foundation segura.
- Qualquer implementacao real exige escopo explicito, revisao de seguranca e alinhamento com
  `delfos-api` e `delfos-web`.

## Current Hardening Status

A fase atual e **Delfos Connectors Skeleton Safety Hardening**.

O skeleton seguro e validado por 106 testes unitarios (contratos, helpers de seguranca,
`validateExecutionCommand` e `FakeConnectorAdapter` deterministico), todos passando no estado
atual.

Marco de estabilizacao da foundation (2026-05-16): documentacao agent-ready, testes
unit/integration reforcados, API E2E smoke com MongoDB em memoria, Web Playwright E2E smoke,
connectors hardening e CI hardening. Numeros atuais - `delfos-api`: 406 testes + 12 E2E;
`delfos-web`: 262 testes Flutter + 21 Playwright E2E; `delfos-connectors`: 106 testes. O E2E de
API e o E2E de Web permanecem em jobs separados/opcionais.

Mesmo com o skeleton tecnico, continuam fora de escopo: conector real, worker real, fila real,
cache real, scheduler real, local agent real, SQL/API externa real, export real, descriptografia
real de credenciais e acesso a fonte de cliente. A execucao real permanece bloqueada.
