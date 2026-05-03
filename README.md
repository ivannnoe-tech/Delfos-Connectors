# delfos-connectors

Foundation documental do futuro servico de conectores do Delfos Analytics.

> Status: repositorio de governanca, contratos conceituais e isolamento.
> Nao contem conector real, worker, fila, cache, scheduler, local agent, driver de banco,
> chamada externa, execucao real de query ou descriptografia real de credenciais.

## Current State

Este repositorio registra a fronteira futura de runtime/connectors. Ele existe para manter as
decisoes versionadas fora da raiz local `D:\Delfos_Analytics_Project`, que nao e um repositorio
Git.

No estado atual do Delfos:

- `delfos-api` registra catalogos, referencias seguras, readiness, execution requests foundation,
  runtime events e auditoria segura;
- `delfos-web` exibe catalogos, builders declarativos, dry-run, demo execute e timeline
  foundation;
- `delfos-connectors` documenta contratos futuros, mas ainda nao executa nada;
- `credentialRef` e uma referencia segura, nunca o segredo;
- `connectionId` e uma referencia de configuracao, nunca uma connection string;
- `tenantId` e boundary obrigatorio, nao filtro opcional.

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
- Nao adicionar `package.json`, `src/`, testes ou toolchain antes da fase Skeleton Foundation.
- Qualquer implementacao real exige escopo explicito, revisao de seguranca e alinhamento com
  `delfos-api` e `delfos-web`.

## Next Planned Phase

A proxima fase planejada e **Delfos Connectors Skeleton Foundation**.

Somente depois desta documentacao estar organizada, essa fase podera criar:

- `package.json`;
- `tsconfig`;
- ESLint, Prettier e Jest, se aplicavel;
- `src/`;
- contratos TypeScript;
- testes unitarios de contratos/sanitizacao;
- fake connector adapter.

Mesmo na Skeleton Foundation, continuam fora de escopo: conector real, worker real, fila real,
cache real, scheduler real, local agent real, SQL/API externa real, export real e acesso a fonte
de cliente.
