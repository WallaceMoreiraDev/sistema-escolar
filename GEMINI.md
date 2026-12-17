# Manual de Padrões de Engenharia de Software e Diretrizes de Código

> **DOCUMENTO MANDATÓRIO:** Define as regras absolutas de arquitetura, qualidade e segurança do **Prumo - Plataforma Escolar** (React + Hono/Cloudflare Workers + Supabase). Em caso de conflito com documentos locais (como `backend/GEMINI.md`), **este `GEMINI.md` da raiz sempre prevalece**.
>
> **NOME OFICIAL DO PRODUTO:** **Prumo - Plataforma Escolar** (abreviado **Prumo**). Manifestos PWA, títulos, metatags e comunicações visuais devem seguir esta nomenclatura.

---

## 1. Princípios Fundamentais
1. **Falhe Rápido (Fail-Fast):** Erros devem estourar na validação de payload ou compilação. Falhas silenciosas são inaceitáveis.
2. **Única Fonte da Verdade (SSOT):** Contratos compartilhados (schemas Zod e DTOs TypeScript) ficam exclusivamente em `/shared`, importados por Frontend e Backend.
3. **Legibilidade sobre Esperteza:** Prefira clareza, nomes descritivos e design simples em vez de tipagens complexas.
4. **Datas e Horas (UTC Always):** Datas transitam e são armazenadas em UTC (ISO 8601). A conversão para o fuso local (`America/Sao_Paulo`) ocorre exclusivamente no Frontend.
5. **Idempotência:** Mutações críticas (`POST`, `PUT`, `PATCH`, `DELETE`) devem ser seguras contra retentativas sem duplicar registros ou efeitos colaterais.

---

## 2. Arquitetura Geral e Integração (Hono + Cloudflare Workers + Supabase)
* **Padrão Backend-for-Frontend (BFF):** O Frontend React **NÃO** faz queries diretas de manipulação de dados no Supabase. Toda comunicação passa pela API Hono.
* **Segurança de Acesso e RLS (CRÍTICO):**
  * O Frontend envia o JWT via `Authorization: Bearer <token>`.
  * O Backend instancia o cliente `SupabaseClient<Database>` *por requisição* aplicando esse token, garantindo execução sob RLS.
  * O uso de `service_role_key` é **ESTRITAMENTE PROIBIDO** em rotas HTTP comuns de clientes; só é autorizado em *background jobs* (Cron Triggers / `waitUntil`), *webhooks* e manutenção, com justificativa documentada.
* **Database Migrations & Transações:**
  * Toda alteração estrutural (tabelas, colunas, RLS, functions) é feita via **Supabase Migrations CLI** (`supabase/migrations`). Proibido alterar schema direto pelo Dashboard.
  * Mutações multi-tabela ou que exigem atomicidade devem usar **Postgres RPCs (Stored Procedures)** transacionais.
* **Nomenclatura do Banco:** Tabelas e colunas em `snake_case`; DTOs de resposta da API mapeados para `camelCase`.
* **Sincronização do Schema:** Antes de codificar ou manter código Backend que toque no banco, rodar `npm run db:types` em `/backend` (ou atualizar `shared/types/database.types.ts` após novas migrations). Proibido supor colunas sem verificar o schema real.

---

## 3. Contratos de API, Tratamento de Erros e Observabilidade
* **Envelope HTTP Padronizado:**
  * Sucesso: `{ "success": true, "data": ..., "meta": { "pagination": ... } }`
  * Erro de validação Zod: `{ "success": false, "code": "VALIDATION_ERROR", "details": [{ "path": "...", "message": "..." }] }`
* **Códigos de Erro Tipados (CRÍTICO):**
  * A API retorna códigos tipados (`AppError("CODE", statusCode)`), nunca strings de UI soltas como regra padrão.
  * O Frontend mantém o dicionário `errorMessages.ts` mapeando os códigos para mensagens amigáveis em pt-BR.
* **Manejo de Erros e Segurança na Borda (Hono + Cloudflare Workers):**
  * Exceções são centralizadas no handler global `app.onError(errorHandler)` sem vazar stack traces em produção.
  * Aplicar headers de segurança (`secureHeaders()`), CORS configurado e rate limiting / cotas anti-abuso na borda e nos serviços críticos.
  * Usar **logs estruturados JSON** (`JSON.stringify`), jamais logando PII, senhas, tokens ou segredos.

---

## 4. Padrões de Backend (`/backend`)
* **Arquitetura em Camadas:**
  * **Routes:** Acoplam middlewares (`authMiddleware`, `requireRole`, `validateBody`/`validateQuery`/`validateParam`) aos Controllers.
  * **Controllers:** Orquestram Request/Response HTTP e invocam Services.
  * **Services:** Concentram 100% da regra de negócio; não conhecem `Context` HTTP.
  * **Repositories:** Única camada autorizada a acionar o Supabase (`SupabaseClient<Database>`), sem lógica de negócio.
* **Validação e Ambiente:**
  * Todo payload, query e param deve ser validado com middlewares Zod antes do Controller.
  * Variáveis de ambiente são validadas com Zod (`env.ts`) para falhar rápido caso falte configuração obrigatória.
* **Zero `any` e SSOT:** Proibido redefinir contratos de `/shared` ou usar `any` em rotas, middlewares e controllers.
* **Leitura Econômica de Domínio:** `backend/GEMINI.md` só deve ser lido em tarefas que alterem backend/API. Em caso de divergência (ex.: paginação fixa antiga de 5 itens ou lista legada de MIME types), **este `GEMINI.md` da raiz prevalece**.

---

## 5. Padrões de Frontend (`/frontend`)
* **Feature-Sliced Design:** Domínios coesos em `/features/<dominio>/{components,api,hooks,utils}` (evitar pastas achatadas genéricas).
* **Separação de Responsabilidades:** Componentes apresentacionais recebem props; containers acionam hooks/estado.
* **Data Fetching e Formulários:**
  * **TanStack Query** obrigatório para requisições assíncronas (proibido `useEffect` + `useState` manual para fetching).
  * **React Hook Form + Zod** obrigatórios para formulários com validação por schema.
* **Prevenção de XSS:** Proibido usar `dangerouslySetInnerHTML` sem biblioteca de sanitização instalada (`DOMPurify` *(futuro)*). Formatação simples de texto colado (negrito e links) deve usar renderização JSX segura.
* **Estilização e Skeletons:**
  * Tailwind CSS + componentes/tokens descritos no `STYLEGUIDE.md`. Proibido criar arquivos `.css` soltos fora de `index.css`.
  * Proibido texto genérico de carregamento ("Carregando..."). Usar sempre **Skeleton loaders**.
* **Paginação Visual:**
  * Widgets de dashboard: sem paginação, até 3 itens.
  * Listas mobile compactas / popovers: padrão de **5 itens por página**.
  * Tabelas e grades desktop: **10–12 itens por página** para evitar buracos visuais e cliques excessivos.
* **Feedback e Ícones:**
  * Proibido `window.alert`, `window.confirm` e `window.prompt`. Usar modais e feedbacks integrados ao design system.
  * Proibido emojis nativos em labels, UI e código criados pela IA — usar exclusivamente ícones vetoriais (**Lucide React**). Textos colados pelo usuário (ex.: avisos) devem ser renderizados/sanitizados com segurança sem corromper o conteúdo original.

---

## 6. Qualidade de Código, Manutenibilidade e Documentação
* **TypeScript Estrito ("No Any"):** `any` é proibido; use `unknown` com Type Guards e Zod.
* **Nomenclatura:** `PascalCase` (Componentes, Interfaces, Classes, Enums), `camelCase` (variáveis, funções, propriedades), `UPPER_SNAKE_CASE` (constantes globais e env vars).
* **Reuso e Tamanho de Arquivos (Anti-Retrabalho):**
  * Antes de criar novo padrão de UI, modal ou hook, verificar e reutilizar os componentes já existentes no projeto.
  * Se um arquivo de tela ou modal ultrapassar **~400 linhas** ao receber nova feature ou refatoração, propor/executar a quebra em subcomponentes por domínio ou aba.
* **JSDoc:** Funções complexas, regras de negócio em Services e utilitários devem possuir JSDoc conciso.
* **Ferramentas Reais vs. Futuras:**
  * **Ativos hoje:** `npm run lint` (`oxlint`) no Frontend e `npx tsc --noEmit` no Backend e Frontend.
  * **Desejáveis *(futuro)*:** suíte de testes automatizados (unitários/integração/E2E), ESLint/Prettier, Husky + `lint-staged` e documentação OpenAPI/Swagger.

---

## 7. Git Workflow e Deploy
* **Proibição de Commits Diretos:** Nunca commitar ou fazer push direto em `main`, `master` ou `develop`. Trabalhar em branches `feature/*`, `bugfix/*`, `hotfix/*` ou `chore/*`.
* **Conventional Commits em Português:** `tipo(escopo): descrição em português` (ex.: `feat(gremio): ...`, `fix(auth): ...`).
* **Atomicidade:** Separar commits por escopo/natureza (`db`, `shared`, `backend`, `frontend`).
* **Segurança de Repositório:** Nunca commitar `.env`, `.dev.vars` ou segredos; nunca fazer *force push* em branch compartilhada.

---

## 8. Protocolo de Atuação da IA (Modo Orchestrator Único)
* **Fluxo por Camadas:** Quando uma tarefa cruzar camadas, planejar e executar na ordem `supabase` → `shared` → `backend` → `frontend`.
* **As 4 Perguntas de Ouro (apenas para NOVAS rotas/regras de negócio):** Antes de codificar uma **nova** rota ou regra de negócio no Backend, confirmar se estão definidos: (1) Autorização, (2) Validação/limites, (3) Filtros/paginação e (4) Efeitos colaterais. Em correções de bugs ou ajustes de UI onde a regra já existe, não travar a execução.
* **`FRONTEND_HANDOFF.md`:** Mantido apenas como referência histórica/legada; não é obrigatório lê-lo nem atualizá-lo em tarefas full-stack do Orchestrator.
* **Zero Commits/Deploys Automáticos:** Nunca executar `git commit`, `git push`, `git merge`, `supabase db push` ou `wrangler deploy` sem autorização explícita.
* **Protocolo Git (3 passos):** Ao receber pedido de versionamento/deploy, executar sempre: (1) **Análise** (`git status` + escopos), (2) **Proposta** com os comandos exatos e (3) **Espera** perguntando `"Posso prosseguir com esses comandos?"`.
* **Validação Obrigatória pós-edição:** Rodar `npx tsc --noEmit` (Backend e/ou Frontend) e `npm run build` (Frontend) ou `npx wrangler deploy --dry-run` (Backend) antes de propor commit/deploy. Remover quaisquer `.js`/`.d.ts` transpilados acidentalmente no código-fonte.

---

## 9. Regras de Otimização e Escalabilidade da API
1. **Delegação de Tempo ao Cliente:** Rotas com janela temporal exigem `startDate` e `endDate` via Query Params; o Frontend calcula o período local e envia em UTC.
2. **Limite de Intervalo no Zod:** Todo intervalo `startDate`/`endDate` deve validar diferença máxima de dias no Zod (ex.: 45 dias em eventos, 366 dias em crescimento admin).
3. **Paginação Real no Banco:** Proibido retornar tabelas inteiras; usar `.range()` (`LIMIT`/`OFFSET`) no repositório Supabase.
4. **Middlewares como Guarda-Costas:** JWT e papéis (`requireRole`) ficam nos middlewares de rota; Services e Repositories aplicam as regras de pertencimento e negócio.
