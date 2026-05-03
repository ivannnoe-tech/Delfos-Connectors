# Multitenancy and Isolation

> Status: documento normativo para a foundation futura de connectors.
> Escopo: isolamento obrigatorio por tenant, fonte, comando, resultado, evento, log e cache/fila
> futuros.

## 1. Regra principal

`tenantId` e boundary obrigatorio. Ele nao e filtro opcional, default implicito nem valor global
do processo.

Dados, metadados, logs, eventos, resultados, erros, caches, comandos, credenciais e execucoes de
um tenant nunca podem se misturar, vazar ou ser reaproveitados por outro tenant.

## 2. Regras obrigatorias

- toda operacao valida `tenantId`;
- toda consulta futura e escopada por `tenantId`;
- todo comando carrega `tenantId`;
- todo resultado carrega `tenantId`;
- todo evento carrega `tenantId`;
- todo log carrega `tenantId`, sem dados sensiveis;
- toda fila futura transporta `tenantId` no envelope;
- todo cache futuro usa chave composta com `tenantId`;
- toda metrica futura deve ser agregada sem expor dados entre tenants;
- nunca existe fallback para buscar recurso sem `tenantId`;
- nunca existe execucao cross-tenant implicita;
- nunca existe reaproveitamento de conexao entre tenants sem isolamento explicito;
- nunca existe variavel global mutavel guardando contexto de tenant atual;
- nunca existe singleton de conexao externa que ignore `tenantId` ou `sourceId`.

## 3. Escopo de fonte

Um mesmo tenant pode ter varias fontes. O isolamento minimo de fonte combina:

- `tenantId`;
- `connectionId`;
- `credentialRef`;
- `sourceType`;
- `capability`;
- `schemaMappingVersion`, quando aplicavel.

O futuro `ConnectorSourceScope` deve ser montado a partir de referencias validadas pelo
`delfos-api`. O `delfos-connectors` nao deve aceitar resource IDs soltos sem confirmar que eles
pertencem ao `tenantId` do comando.

## 4. Comandos

Todo `ConnectorExecutionCommand` futuro deve conter:

- `executionRequestId`;
- `tenantId`;
- `requestId`;
- `correlationId`;
- `capability`;
- `mode`;
- `connectionId`, quando aplicavel;
- `credentialRef`, quando aplicavel;
- referencias declarativas necessarias para a capability.

Comando sem `tenantId`, sem `executionRequestId`, sem `requestId`, sem `correlationId` ou sem
`capability` deve ser rejeitado antes de qualquer tentativa de execucao.

## 5. Resultados e eventos

Todo resultado e evento futuro deve carregar:

- `tenantId`;
- `executionRequestId`;
- `requestId`;
- `correlationId`;
- status ou event type;
- `safeMetadata` quando necessario.

Resultados nao podem conter dados de outro tenant. Eventos nao podem conter payload completo,
segredo, stack trace ou dados pessoais desnecessarios.

## 6. Cache futuro

Cache, se aprovado futuramente, deve ser apenas conceitual ate haver implementacao autorizada.

Regras para qualquer desenho futuro:

- chave composta por `tenantId + connectionId + capability + parametersHash`;
- nunca cachear secrets;
- nunca cachear erro bruto;
- nunca usar cache global sem tenant scope;
- nunca reaproveitar resultado entre tenants;
- incluir TTL, invalidacao, auditoria e politica de mascaramento antes de implementar.

## 7. Fila futura

Fila, se aprovada futuramente, deve transportar o command envelope completo e seguro.

Regras:

- envelope carrega `tenantId`;
- worker futuro valida `tenantId`, `executionRequestId`, capability e source scope;
- dead-letter e sanitizada;
- logs sao metadata-only;
- retries respeitam capability, timeout, idempotencia e limites;
- nenhum retry deve tentar resolver recurso sem tenant.

## 8. Varias empresas com dados diferentes

O Delfos deve aceitar que cada empresa tenha:

- tabelas diferentes;
- campos diferentes;
- nomes diferentes;
- tipos diferentes;
- regras diferentes;
- schemas diferentes;
- granularidades diferentes;
- formatos diferentes de data, moeda e status.

Por isso, o runtime futuro nao pode executar assumindo contrato fisico unico. A normalizacao deve
passar por connection, `credentialRef`, field mappings, dataset, query definition e
dashboard/report definition.

## 9. Validacao de compatibilidade

O futuro runtime deve bloquear ou degradar execucoes quando:

- mapping obrigatorio estiver ausente;
- `schemaMappingVersion` estiver desatualizado;
- campo fisico esperado nao existir mais;
- tipo da fonte for incompativel com o dataset;
- capability solicitada nao estiver autorizada para a fonte;
- tenant ou connection nao corresponderem as referencias.

Warnings podem orientar ajustes. Blockers devem impedir execucao real.

## 10. Proibicoes de isolamento

- buscar por `connectionId` sem `tenantId`;
- buscar por `credentialRef` sem `tenantId`;
- buscar por `datasetId` sem `tenantId`;
- aceitar comando com `tenantId` diferente do resource scope;
- compartilhar pool/conexao externa entre tenants sem chave composta;
- manter tenant atual em memoria global;
- inferir tenant por ultimo request;
- usar cache, fila, evento ou log sem `tenantId`.
