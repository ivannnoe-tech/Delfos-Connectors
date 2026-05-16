# AGENTS.md — Delfos Analytics (Connectors)

> Guia canônico de agentes (IA, CLI ou automação) para o repositório **delfos-connectors**.
> Enxuto por design: **referencia** as regras compartilhadas em vez de duplicá-las.

## Propósito do delfos-connectors

`delfos-connectors` é a **foundation documental** e a **Skeleton Foundation TypeScript** do
futuro serviço de conectores do Delfos Analytics. Ele versiona, fora da raiz local não-Git
`D:\Delfos_Analytics_Project`, as decisões, contratos e fronteiras do runtime de connectors.

O repositório existe para que a futura implementação real **não nasça acoplada** a controllers
da `delfos-api`, ao `delfos-web`, a SQL físico de dashboards ou a payloads inseguros.

## Limite atual

A fase atual é **Delfos Connectors Skeleton Safety Hardening**. O repositório contém **apenas**:

- contratos TypeScript internos (command, context, scope, capability, mode, status, result,
  error, event, safe metadata, data preview, schema inspection, sanitized log);
- helpers puros de sanitização e detecção de forbidden fields;
- `validateExecutionCommand` (validação de comando seguro, sem lançar erro bruto);
- `FakeConnectorAdapter` — fictício e determinístico, apenas para foundation/testes.

**Fora de escopo (NÃO implementar):** execução real, conector real (SQL Server, PostgreSQL,
MySQL, MongoDB, REST), worker, fila, cache, scheduler, local agent, dispatch real, teste real de
conexão, discovery real de schema, export real, chamada a banco/API/arquivo/fonte de cliente e
**descriptografia real de credenciais**. O fake adapter não acessa rede, banco, secret real ou
provider de credenciais; modos `execute` e `export` retornam `not_supported`.

## Relação com delfos-api

As **regras canônicas compartilhadas** vivem no repositório `delfos-api`:

- [`delfos-api/AGENTS.md`](../delfos-api/AGENTS.md) — governança de agentes e stop conditions (§9).
- [`delfos-api/docs/`](../delfos-api/docs/) — documentação canônica do projeto.
- [`delfos-api/docs/quality-checklist.md`](../delfos-api/docs/quality-checklist.md) — DoD canônica.
- Camada agent-ready canônica: `delfos-api/docs/agent-*.md`
  (ex.: `agent-operating-model.md`, `agent-validation-checklist.md`, `agent-stop-conditions.md`).

Em caso de divergência entre este arquivo e os docs canônicos do `delfos-api`, **prevalecem os
canônicos**. Registre a divergência como pendência de validação humana.

## ADRs relevantes

- **Neste repositório:**
  [ADR-0013](./docs/adr/ADR-0013-connectors-boundary-and-multitenant-runtime-contract.md) —
  connectors boundary e contrato de runtime multitenant.
- **No `delfos-api`:** ADR-0008, ADR-0012, ADR-0015, ADR-0021, ADR-0022.
  - ADR-0008 a ADR-0012 definem conectores reais, local agent, filas, cache e workers como
    fases futuras, não introduzíveis sem decisão explícita.
  - ADR-0015 documenta o planejamento da bridge `ExecutionRequest → ConnectorExecutionCommand`.
  - **ADR-0021 e ADR-0022 estão `Proposed` e bloqueiam execução real.**

## Regra de tamanho de arquivo

Fonte canônica: [`delfos-api/docs/quality-checklist.md`](../delfos-api/docs/quality-checklist.md) §0.1.

| Faixa               | Regra                                                                |
| ------------------- | -------------------------------------------------------------------- |
| Até 300 linhas      | Alvo. Manter arquivos pequenos e coesos.                             |
| 301–450 linhas      | Permitido; avaliar divisão natural por responsabilidade.             |
| 451–600 linhas      | Permitido **somente com justificativa objetiva no relatório final**. |
| Acima de 600 linhas | **Proibido** sem **validação humana explícita** — parar e pedir.     |

## Stop conditions

Fonte canônica: `delfos-api/docs/agent-stop-conditions.md` (base em
[`delfos-api/AGENTS.md` §9](../delfos-api/AGENTS.md)). O agente **deve parar e pedir validação
humana** antes de prosseguir, em especial quando:

- houver intenção de **dispatch real** sem ADR aprovada;
- houver intenção de **descriptografia real de credenciais** sem ADR aprovada;
- um **secret, token ou credencial** puder aparecer em log, erro, timeline ou resultado;
- for necessário **promover uma ADR `Proposed → Accepted`** (em especial ADR-0021/0022);
- houver **divergência entre ADR, `AGENTS.md` e código**;
- não for possível validar **build, teste ou lint**;
- ultrapassar **600 linhas** em um arquivo, ou executar **ação destrutiva**.

## Proibições explícitas

- Secrets, tokens, credenciais, connection strings ou headers sensíveis em logs.
- Dispatch real para connectors sem ADR aprovada.
- Descriptografia real de credenciais sem ADR aprovada.
- Conector real (ou worker, fila, cache, scheduler, local agent) sem escopo aprovado,
  revisão de segurança e alinhamento com `delfos-api` e `delfos-web`.
- `tenantId` usado como filtro opcional em vez de boundary obrigatório.
- Versionar tokens, passwords, private keys, payload real de cliente ou dados de outro tenant.

## Validações esperadas

Antes de reportar uma tarefa como concluída (requer Node.js 24):

```bash
npm run format:check
npm run lint
npm test          # Vitest
npm run build
```

## Relatório final obrigatório

Toda tarefa deve terminar com um relatório contendo, no mínimo:

- **Arquivos alterados/criados** — lista completa com caminhos.
- **Validações executadas** — comandos acima e seus resultados.
- **Arquivos >450 linhas** — listados e justificados (regra §0.1).
- **Pendências** — itens marcados como **"precisa validação humana"**, sem decisão autônoma.

> Este AGENTS.md não autoriza nenhuma implementação real. ADR-0021 e ADR-0022 permanecem
> `Proposed` e bloqueiam execução real de connectors.
