# delfos-connectors

Foundation documental do futuro servico de conectores do Delfos Analytics.

> Status: foundation de contratos, fronteiras e isolamento.
> Esta pasta nao contem conector real, worker, fila, cache, scheduler, local agent, driver de banco,
> chamada externa, execucao real de query ou descriptografia real de credenciais.

## Proposito

O `delfos-connectors` sera, em fase futura aprovada, o servico responsavel por executar comandos
controlados relacionados a fontes externas. Ele devera operar atras do `delfos-api`, nunca atras
do `delfos-web` diretamente.

Nesta fase, o objetivo e apenas registrar:

- responsabilidades futuras por servico;
- contrato conceitual do envelope de comando e resultado;
- limites de seguranca;
- isolamento multitenant obrigatorio;
- suporte a varias fontes, schemas e mapeamentos por empresa;
- anti-patterns proibidos antes da implementacao real.

## Fronteira atual

No estado atual do Delfos:

- `delfos-api` registra catalogos, referencias seguras e execution requests foundation;
- `delfos-web` exibe catalogos, dry-run, demo execute e timeline foundation;
- `delfos-connectors` ainda nao executa nada;
- `credentialRef` e somente uma referencia segura, nunca o segredo;
- `connectionId` e somente uma referencia de configuracao, nunca uma connection string;
- `tenantId` e boundary obrigatorio, nao filtro opcional.

## Documentos

- [Connectors Foundation](./docs/connectors-foundation.md)
- [Multitenancy and Isolation](./docs/multitenancy-and-isolation.md)
- [Security Boundaries](./docs/security-boundaries.md)
- [Runtime Contracts](./docs/runtime-contracts.md)

## Fora de escopo desta fase

- conector SQL Server real;
- conector PostgreSQL real;
- conector MySQL real;
- conector MongoDB real;
- conector REST real;
- local agent;
- filas, workers, scheduler ou cache;
- execucao real;
- export real de PDF, Excel ou CSV;
- descriptografia real de credenciais no fluxo connectors;
- tunnel, bridge ou acesso on-premise.

Qualquer implementacao real deve ter escopo explicito, revisao de seguranca e documentacao
atualizada antes de tocar API, Web ou fonte de cliente.
