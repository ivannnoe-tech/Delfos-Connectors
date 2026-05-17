# Delfos Connectors Foundation

> Status: documento conceitual/foundation.
> Escopo: responsabilidades, fronteiras e guardrails do futuro `delfos-connectors`.
> Nao implementa conector, worker, fila, cache, scheduler, local agent, execucao real ou acesso a
> fonte de cliente.

## 1. Objetivo

Preparar a fronteira tecnica para uma fase futura de execucao controlada sem alterar o estado
atual da plataforma. Esta fase documenta como o futuro servico de conectores devera receber
comandos seguros, validar tenant/capability, aplicar limites e retornar apenas eventos,
metadados, previews ou erros sanitizados.

O `delfos-connectors` nao deve ser usado para contornar a foundation atual. Enquanto nao houver
implementacao aprovada, `dry_run` e `demo` continuam sendo fluxos administrativos do `delfos-api`
e do `delfos-web`, sem acesso a dados reais.

## 2. Responsabilidades por componente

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

### delfos-connectors

- futuramente executara comandos controlados;
- recebera apenas command envelope seguro;
- validara `tenantId`, `executionRequestId` e `capability`;
- aplicara limites de execucao, volume, concorrencia e resposta;
- respeitara `timeoutMs`;
- retornara apenas resultado sanitizado;
- separara contexto por tenant e fonte;
- impedira mistura de dados entre tenants;
- produzira eventos seguros;
- nunca logara secrets;
- nunca retornara stack trace bruto;
- nunca compartilhara conexao, cache ou estado entre tenants sem chave de isolamento.

### Local agent futuro

O local agent sera uma fase posterior para fontes on-premise. Ele nao deve ser implementado agora.
Antes de existir, precisara de politica propria para autenticacao, autorizacao, tunnel ou bridge,
rotacao, revogacao, atualizacao, observabilidade e isolamento.

## 3. Fluxo conceitual futuro

```text
delfos-web
  -> delfos-api
     -> valida auth, tenant, actor, readiness e referencias declarativas
     -> registra execution request e auditoria segura
     -> emite ConnectorExecutionCommand futuro
        -> delfos-connectors
           -> valida envelope, tenant, capability, source scope e limites
           -> executa somente capacidade autorizada
           -> retorna ConnectorExecutionResult ou ConnectorExecutionError sanitizado
     -> delfos-api registra eventos e entrega estado seguro ao web
```

Nenhuma etapa autoriza acesso direto do web a fonte externa, SQL livre no controller da API,
payload bruto em timeline ou reaproveitamento cross-tenant.

## 4. Capabilities futuras

Capabilities previstas, sem implementacao nesta fase:

- `test_connection`;
- `inspect_schema`;
- `preview_dataset`;
- `execute_query_preview`;
- `generate_report_preview`;
- `export_report`;
- `refresh_dashboard_data`;
- `validate_mapping`;
- `estimate_query_cost`.

Toda execucao futura deve declarar exatamente uma capability autorizada. Capabilities devem ter
politicas proprias de permissao, limites, idempotencia e dados permitidos.

## 5. Modos futuros

- `dry_run`;
- `demo`;
- `preview`;
- `execute`;
- `export`.

Nesta fase, `dry_run` e `demo` ja existem como foundation na API/Web. Eles nao devem ser
reinterpretados como execucao real.

## 6. Estados futuros

Estados possiveis para runtime/connectors:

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

Nem todos precisam estar implementados agora. O estado atual da API/Web ja usa um subconjunto para
execution requests foundation, dry-run, demo execute e timeline.

## 7. Varias empresas, varias fontes

O Delfos deve suportar muitos tenants simultaneamente. Cada tenant pode ter varias fontes:

- SQL Server;
- PostgreSQL;
- MySQL;
- MongoDB;
- APIs REST;
- arquivos;
- fontes futuras.

Cada fonte deve ser isolada por:

- `tenantId`;
- `connectionId`;
- `credentialRef`;
- `sourceType`;
- `capability`;
- `schemaMappingVersion`, quando aplicavel.

## 8. Schemas e campos diferentes

O Delfos nao deve assumir que empresas diferentes possuem as mesmas tabelas, campos, nomes,
tipos, regras, granularidade ou formatos de data, moeda e status.

O caminho correto e:

```text
connection
  -> credentialRef
  -> field mappings / De-Para
  -> dataset
  -> query definition
  -> dashboard/report definition
  -> runtime command derivado da cadeia declarativa
```

Dashboards, widgets e relatorios nao devem depender diretamente de nomes fisicos de campos.
Query/report/dashboard devem passar por dataset e mapping antes de qualquer execucao futura.

## 9. Politica de schema e mapping

- schema real da fonte pode variar por tenant;
- mapping e obrigatorio para transformar dados externos em modelos logicos do Delfos;
- query/report/dashboard nao dependem de campos fisicos sem contrato/mapping;
- mudancas de schema devem gerar warning ou blocker futuro;
- `schemaMappingVersion` rastreia compatibilidade;
- preview futuro deve respeitar mapping, limites, mascaramento e tenant/source scope.

## 10. Anti-patterns proibidos

> A lista canonica de campos proibidos (secrets, tokens, connection strings, headers sensiveis,
> stack trace bruto etc.) e as regras conceituais de cache e fila futuros vivem em
> [`security-boundaries.md`](./security-boundaries.md). Os itens abaixo sao um resumo de
> anti-patterns gerais; em caso de duvida, `security-boundaries.md` prevalece.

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

## 11. Fora de escopo desta fase

- conector SQL Server real;
- conector PostgreSQL real;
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
- tunnel/on-premise.
