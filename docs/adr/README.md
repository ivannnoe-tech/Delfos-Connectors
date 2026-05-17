# Architecture Decision Records (ADRs) — delfos-connectors

Este diretorio versiona as decisoes arquiteturais especificas do repositorio
`delfos-connectors` (foundation documental e Skeleton Foundation TypeScript do futuro servico
de conectores).

---

## O que e um ADR

Um ADR documenta **uma decisao arquitetural especifica**, seu contexto, alternativas e
consequencias. ADRs sao imutaveis: quando uma decisao e revogada, cria-se um novo ADR que
**superseda** o anterior, em vez de editar o original.

---

## Numeracao entre repositorios

A numeracao de ADRs do Delfos Analytics e **continua entre repositorios**. O `delfos-api` mantem
a sequencia principal (ADR-0001 em diante; a sequencia segue crescendo no repositorio
`delfos-api`). O `delfos-connectors` versiona apenas o ADR que nasceu sob a fronteira de
connectors:

- **ADR-0013** vive aqui (`delfos-connectors/docs/adr/`) por pertencer ao escopo de governanca
  documental deste repositorio. Por historico, usa prefixo maiusculo `ADR-`; os ADRs do
  `delfos-api` usam prefixo minusculo `adr-`. A padronizacao de nomenclatura fica para fase
  futura.

O indice completo da sequencia principal esta em `delfos-api/docs/adr/README.md`
(repositorio `delfos-api`).

---

## Indice (delfos-connectors)

| Nº                                                                         | Titulo                                               | Status   |
| -------------------------------------------------------------------------- | ---------------------------------------------------- | -------- |
| [0013](./ADR-0013-connectors-boundary-and-multitenant-runtime-contract.md) | Connectors boundary and multitenant runtime contract | Accepted |

---

## ADRs relacionados no `delfos-api`

Decisoes que impactam diretamente a fronteira de connectors e sao mantidas no `delfos-api`:

- ADR-0008 — delfos-connectors and integration execution
- ADR-0012 — Local connectors agent and on-premise sources
- ADR-0014 — Runtime execution requests foundation
- ADR-0015 — Runtime connectors command envelope bridge (Proposed)
- ADR-0021 — Credential decryption in future execution (Proposed)
- ADR-0022 — Connector dispatch transport (Proposed)
- ADR-0024 — Phase 1 and Phase 2 definition

> Execucao real de conectores, worker, fila, cache, scheduler, local agent, dispatch real e
> descriptografia real de credenciais continuam **fora de escopo**. Qualquer implementacao real
> exige ADR aprovada e revisao de seguranca.
