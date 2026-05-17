# Security Boundaries

> Status: documento normativo para a foundation futura de connectors.
> Escopo: credenciais, payloads proibidos, logs, erros, previews, cache e fila conceituais.
> Este documento e a **fonte canonica unica** da lista de campos proibidos (secao 2) e das
> regras conceituais de cache e fila futuros (secoes 8 e 9). Outros documentos apontam para este
> documento em vez de duplicar essas listas.

## 1. Regras principais

- `credentialRef` nao e secret.
- `connectionId` nao e connection string.
- `tenantId` e obrigatorio.
- `executionRequestId` e obrigatorio.
- `requestId` e `correlationId` sao obrigatorios para rastreabilidade.
- toda execucao deve estar vinculada a um tenant;
- toda execucao deve estar vinculada a uma capability autorizada;
- todo resultado deve voltar em envelope sanitizado;
- todo erro deve ser sanitizado antes de ir para API, Web ou timeline;
- todo log deve ser metadata-only sempre que possivel.

## 2. Campos proibidos

Os campos abaixo sao proibidos em payloads operacionais livres, logs, timeline, erros e resultados
retornados ao `delfos-api`/`delfos-web`:

- `password`;
- `token`;
- `accessToken`;
- `refreshToken`;
- `secret`;
- `clientSecret`;
- `privateKey`;
- apiKey bruta;
- connection string bruta;
- headers sensiveis;
- cookies;
- stack trace bruto;
- `error.toString()` bruto;
- payload completo de fonte externa sem sanitizacao;
- dados pessoais desnecessarios;
- dados de outro tenant;
- qualquer credencial descriptografada.

Nomes equivalentes, variacoes de casing e aliases tambem devem ser tratados como proibidos.

## 3. Credenciais

O futuro connectors runtime deve receber apenas `credentialRef` e metadados seguros. A resolucao
de segredo, quando aprovada em fase futura, deve ocorrer em provider seguro e com menor
privilegio.

Regras:

- segredo real nunca trafega pelo `delfos-web`;
- segredo real nunca aparece em response, log, timeline ou auditoria;
- `credentialRef` deve ser tenant-scoped;
- `credentialRef` nao deve ser tratado como autorizacao suficiente;
- qualquer descriptografia real no fluxo connectors esta fora de escopo desta fase.

## 4. Erro sanitizado

O futuro `delfos-connectors` deve retornar erros em envelope seguro:

```json
{
  "code": "CONNECTOR_TIMEOUT",
  "safeMessage": "A fonte nao respondeu dentro do limite configurado.",
  "category": "timeout",
  "retryable": true,
  "tenantId": "tenant_demo_001",
  "executionRequestId": "exec_req_demo_001",
  "correlationId": "corr_demo_001",
  "occurredAt": "2026-05-03T12:00:00.000Z",
  "safeMetadata": {
    "capability": "preview_dataset",
    "timeoutMs": 5000
  }
}
```

Nao retornar:

- stack trace bruto;
- erro original bruto;
- mensagem completa do driver se tiver segredo;
- SQL completo com valores sensiveis;
- headers;
- tokens;
- connection string.

## 5. Preview e resultado

Resultados futuros devem respeitar:

- `maxRows`;
- `previewLimit`;
- `timeoutMs`;
- masking;
- tenant scope;
- source scope;
- metadata sanitizada;
- schema logico, quando aplicavel.

Nao retornar dataset completo sem paginacao ou limite. Nao retornar dados de outro tenant. Nao
retornar dados sensiveis sem politica futura explicita.

## 6. Logs e timeline

Logs e timeline devem priorizar metadados:

- `tenantId`;
- `executionRequestId`;
- `requestId`;
- `correlationId`;
- capability;
- mode;
- status;
- duracao;
- contadores;
- codigos de warning/blocker;
- classe de erro segura.

Nao registrar rows completas, payload externo completo, segredo, headers sensiveis, SQL com
valores, cookies, stack trace bruto ou erro bruto.

## 7. Auditoria

Auditoria futura deve registrar acao, tenant, ator, recurso, status, tempos e contadores seguros.
Ela nao deve registrar:

- secrets;
- credenciais descriptografadas;
- payload bruto;
- rows completas;
- dados pessoais desnecessarios;
- connection strings;
- headers sensiveis;
- erros brutos.

## 8. Cache futuro sem implementacao

Se cache for aprovado futuramente:

- chavear por `tenantId + connectionId + capability + parametersHash`;
- nunca cachear secrets;
- nunca cachear erro bruto;
- nunca usar cache global sem tenant scope;
- nunca reaproveitar resultado entre tenants;
- sanitizar conteudo antes de armazenar;
- registrar TTL e politica de invalidacao antes da implementacao.

## 9. Fila futura sem implementacao

Se fila for aprovada futuramente:

- command envelope carrega `tenantId`;
- workers futuros validam `tenantId`;
- dead-letter e sanitizada;
- logs sao metadata-only;
- retries respeitam capability, timeout e idempotencia;
- payloads nao podem conter secret bruto.

## 10. Anti-patterns de seguranca

- permitir header sensivel enviado livremente pelo usuario final;
- salvar secret em metadata, settings, filters, parameters ou timeline;
- retornar erro de driver bruto;
- logar request/response externa completa;
- permitir SQL livre sem contrato, mapping e politica de seguranca;
- gerar export real sem limite, masking e autorizacao;
- usar `credentialRef` como se fosse segredo ou permissao final.
