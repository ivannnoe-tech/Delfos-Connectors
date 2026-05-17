# Documentacao — delfos-connectors

Indice da documentacao da foundation de connectors. Todos os documentos sao
**conceituais/foundation**: descrevem contratos, fronteiras e regras futuras e **nao autorizam
implementacao real**.

## Documentos

| Documento | Conteudo |
| --- | --- |
| [connectors-foundation.md](./connectors-foundation.md) | Responsabilidades por componente, fluxo conceitual futuro, capabilities, modos, estados e fora de escopo da fase atual. |
| [multitenancy-and-isolation.md](./multitenancy-and-isolation.md) | Isolamento obrigatorio por `tenantId`, escopo de fonte, regras de comando/resultado/evento e proibicoes de isolamento. |
| [project-structure.md](./project-structure.md) | Estrutura versionavel do repositorio, relacao com o staging local e responsabilidades dos repositorios. |
| [roadmap.md](./roadmap.md) | Fases documentais e tecnicas de connectors; estado atual, fases concluidas e fases futuras possiveis. |
| [runtime-contracts.md](./runtime-contracts.md) | Contratos conceituais futuros: `ConnectorExecutionCommand`, context, scopes, result, error, event, safe metadata e a bridge conceitual `kind -> capability`. |
| [security-boundaries.md](./security-boundaries.md) | **Referencia operacional principal** dos campos proibidos e das regras conceituais de cache e fila futuros; credenciais, erros sanitizados, logs, auditoria e anti-patterns de seguranca. A ADR-0013 mantem a decisao arquitetural imutavel correspondente. |

## ADRs

As decisoes arquiteturais ficam em [`adr/`](./adr/). Ver
[`adr/README.md`](./adr/README.md) para o indice, a explicacao da numeracao continua entre
repositorios e os ADRs relacionados mantidos no `delfos-api`.

## Dependencias entre documentos

- `security-boundaries.md` e a **referencia operacional principal** da lista de campos proibidos e
  das regras de cache/fila futuros; `multitenancy-and-isolation.md` e `connectors-foundation.md`
  apontam para ela em vez de duplicar essas listas. A ADR-0013 registra a decisao arquitetural
  imutavel correspondente.
- `runtime-contracts.md` referencia as regras de seguranca de `security-boundaries.md` e o
  isolamento de `multitenancy-and-isolation.md`.
- `connectors-foundation.md` define o contexto geral; os demais documentos detalham eixos
  especificos (isolamento, contratos, seguranca).
- `roadmap.md` e `project-structure.md` sao de apoio e nao definem contrato normativo.
