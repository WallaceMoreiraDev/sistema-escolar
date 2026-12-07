# 🤝 Integração Frontend-Backend (Handoff)

> Este documento serve como ponte de comunicação oficial entre o time de Backend (IA/Dev) e o time de Frontend (IA/Dev). Todas as ações que o Frontend precisar tomar devido a alterações de API, banco ou regras de negócio devem ser registradas aqui em formato estrito de checklist.

## 🟢 Concluído: Fase 3A (Etapa 2) — Estatísticas Detalhadas do Admin Geral e CMS Dinâmico de Comunicados (Banners e Modais)

**Data/Contexto:** Disponibilização do painel analítico do Administrador Geral (`GET /api/admin/estatisticas` sem PII) e do CMS dinâmico de comunicados segmentados da plataforma (`CRUD /api/admin/comunicados`, `GET /api/comunicados-ativos` e `POST /api/comunicados-ativos/:id/dispensar`).

### 1. Novos Contratos Compartilhados (`/shared`)
1. **Tipos (`@shared/types/adminStats.types` e `@shared/types/platformAnnouncement.types`, re-exportados em `@shared/types` e `@shared`):**
   - `AdminStatsDTO`, `AdminStatsResumoDTO`, `AdminStatsTurmaDTO`, `AdminStatsPorPlataformaDTO`, `AdminStatsSubgruposDTO`.
   - `AnnouncementType` (`'BANNER' | 'MODAL'`), `AnnouncementStyle` (`'info' | 'destaque' | 'alerta'`), `AnnouncementAudience` (`'TODOS' | 'COM_TURMA' | 'SEM_TURMA' | 'APENAS_LIDERES' | 'TURMA_ESPECIFICA'`).
   - `PlatformAnnouncementDTO`, `CreatePlatformAnnouncementPayload`, `UpdatePlatformAnnouncementPayload`, `ActiveAnnouncementsResponseDTO`, `DismissAnnouncementResponseDTO`.
2. **Schemas Zod (`@shared/schemas/platformAnnouncementSchema`, re-exportado em `@shared/schemas`):**
   - `adminStatsQuerySchema` (`{ turmaId?: uuid }`).
   - `announcementCtaUrlSchema` (aceita apenas `https://...` válida ou rota interna `/app/...`, bloqueando `javascript:`, `data:` e caracteres inválidos).
   - `createPlatformAnnouncementSchema`, `updatePlatformAnnouncementSchema`, `announcementIdParamSchema`, `announcementPaginationQuerySchema`.

### 2. Novas Rotas da API
1. **Administração Geral (`/api/admin/*` — `authMiddleware` + `requireRole(['ADMIN'])`):**
   - **`GET /api/admin/estatisticas?turmaId=...`** -> retorna `ApiResponse<AdminStatsDTO>` com `resumo` (totais de usuários, onboarding, turmas, ativos 24h/72h/7d, checklist, push, PWA, plataformas e subgrupos) e `porTurma` (métricas por turma).
   - **`GET /api/admin/comunicados?page=1&limit=5`** -> listagem paginada (`meta.pagination`), ordenada por `created_at DESC`, incluindo `turmaNome`.
   - **`POST /api/admin/comunicados`** -> cria banner ou modal dinâmico (`201`, validado por `createPlatformAnnouncementSchema`).
   - **`PUT /api/admin/comunicados/:id`** -> atualiza banner ou modal (`200`, validado por `updatePlatformAnnouncementSchema` + consistência contra o registro existente).
   - **`DELETE /api/admin/comunicados/:id`** -> exclui comunicado (`200`).
2. **Usuários Autenticados (`/api/comunicados-ativos` — `authMiddleware`):**
   - **`GET /api/comunicados-ativos`** -> retorna `ApiResponse<ActiveAnnouncementsResponseDTO>` (`{ banners: PlatformAnnouncementDTO[], modal: PlatformAnnouncementDTO | null }`), já filtrados por elegibilidade (RLS), expiração e dispensas do usuário, respeitando o teto de até **3 banners** e **1 modal** por vez.
   - **`POST /api/comunicados-ativos/:id/dispensar`** -> registra de forma idempotente a dispensa cross-device do comunicado (`200`, `{ dismissed: true }`). Retorna `400 VALIDATION_ERROR` caso `dispensavel === false`.

---

### Checklist para o Frontend (Ações Recomendadas para a Frontend AI):
- [x] Criar serviços de API e hooks TanStack Query para `GET /api/admin/estatisticas`, CRUD `/api/admin/comunicados`, `GET /api/comunicados-ativos` e `POST /api/comunicados-ativos/:id/dispensar`.
- [x] No painel do Administrador Geral (`SystemAdminPage.tsx`), adicionar a aba/seção de **Estatísticas da Plataforma** com seletor opcional de turma (`turmaId`), cards de métricas agregadas (sem PII) e tabela/cards por turma.
- [x] No painel do Administrador Geral (`SystemAdminPage.tsx`), adicionar a aba/seção de **Comunicados da Plataforma (Banners e Modais)** com listagem paginada (5 por página), formulário React Hook Form + Zod (`createPlatformAnnouncementSchema` / `updatePlatformAnnouncementSchema`) e controle de segmentação/CTA/expiração.
- [x] Na área autenticada do usuário (`DashboardPage` / layout autenticado), consumir `GET /api/comunicados-ativos` para renderizar até 3 banners inline e no máximo 1 modal dinâmico com botão de dispensar (`POST /api/comunicados-ativos/:id/dispensar`) quando `dispensavel === true` (sem usar `alert`/`confirm` nativos ou emojis).

---

## 🟢 Concluído: Fase 2 (Etapa 2) — Engine Web Push Edge-Native, Preferências Granulares e Cron de Lembretes de Véspera

**Data/Contexto:** Implementação completa do sistema de Notificações Web Push 100% Edge-Native (RFC 8291 `aes128gcm` + RFC 8292 VAPID ES256 + proteção anti-SSRF), rotas autenticadas em `/api/notificacoes`, disparo assíncrono não-bloqueante em criação de eventos e avisos gerais, e Cron Trigger diário de lembretes de véspera (`0 22 * * *` — 19:00 BRT).

### 1. Novos Contratos Compartilhados (`/shared`)
1. **Tipos (`@shared/types/notification.types`, re-exportado em `@shared/types` e `@shared`):**
   - `PushPlatform`: `'android' | 'ios' | 'desktop' | 'web'`
   - `WebPushNotificationType`: `'NOVA_ATIVIDADE' | 'AVISO_GERAL' | 'LEMBRETE_VESPERA' | 'TESTE'`
   - `RegisterPushSubscriptionPayload`: `{ endpoint, p256dh, auth, plataforma, isPwaStandalone, userAgent? }`
   - `DeletePushSubscriptionPayload`: `{ endpoint }`
   - `NotificationPreferencesDTO`: `{ novasAtividades, avisosGerais, lembretesVespera, votacoes, oportunidades, updatedAt? }`
   - `UpdateNotificationPreferencesPayload`: campos opcionais booleanos (`novasAtividades?`, `avisosGerais?`, `lembretesVespera?`, `votacoes?`, `oportunidades?`)
   - `PushConfigStatusDTO`: `{ configured, vapidPublicKey, activeDevicesCount, preferencias }`
   - `TestPushPayload`: `{ endpoint? }`
   - `TestPushResultDTO`: `{ sentCount, expiredRemovedCount }`
   - `WebPushPayloadDTO`: contrato oficial entregue ao Service Worker no evento `push`.
2. **Schemas Zod (`@shared/schemas/notificationSchema`, re-exportado em `@shared/schemas`):**
   - `pushPlatformEnum`, `pushEndpointSchema`, `registerPushSubscriptionSchema`, `deletePushSubscriptionSchema`, `updateNotificationPreferencesSchema`, `testPushSchema`.

### 2. Novas Rotas da API (`/api/notificacoes` — todas exigem `authMiddleware`)
- **`GET /api/notificacoes/config`**
  - Retorna `ApiResponse<PushConfigStatusDTO>` com `configured`, `vapidPublicKey`, `activeDevicesCount` e `preferencias` (com defaults `{ novasAtividades: true, avisosGerais: true, lembretesVespera: true, votacoes: true, oportunidades: false }` quando o usuário ainda não personalizou).
- **`POST /api/notificacoes/subscriptions`**
  - Body validado por `registerPushSubscriptionSchema` + validação anti-SSRF (somente provedores oficiais de Push HTTPS: FCM/Google, Apple APNs, Mozilla, WNS, Opera, Samsung, Brave).
  - Persiste via RPC `upsert_push_subscription` (teto de 5 dispositivos por usuário) e retorna `201` com `{ success: true, data: { id } }`.
- **`DELETE /api/notificacoes/subscriptions`**
  - Body validado por `deletePushSubscriptionSchema` (`{ endpoint }`).
  - Remove a assinatura do próprio usuário (RLS) e retorna `200` com `{ success: true, data: { removed: boolean } }`.
- **`PATCH /api/notificacoes/preferencias`**
  - Body validado por `updateNotificationPreferencesSchema` (exige ao menos 1 campo booleano).
  - Faz upsert preservando os campos não enviados e retorna `200` com `ApiResponse<NotificationPreferencesDTO>`.
- **`POST /api/notificacoes/teste`**
  - Body opcional validado por `testPushSchema` (`{ endpoint? }`).
  - Envia push de verificação exclusivamente para os dispositivos do próprio usuário (via RLS), limpando expirados (`404`/`410`), e retorna `200` com `ApiResponse<TestPushResultDTO>` (`{ sentCount, expiredRemovedCount }`).

### 3. Contrato do Payload Recebido no Service Worker (`WebPushPayloadDTO`)
No evento `self.addEventListener('push', ...)`, `event.data.json()` entregará sempre:
```json
{
  "title": "Nova Prova: Matemática",
  "body": "Entrega em 18/12 às 23:59 — Capítulos 4 e 5",
  "url": "/app/minha-turma/evento/uuid-do-evento",
  "tag": "evento-uuid-do-evento",
  "type": "NOVA_ATIVIDADE"
}
```
- `url`: sempre rota interna segura começando com `/app/` (`/app/dashboard`, `/app/minha-turma/evento/:id`, `/app/mural/aviso/:id`).
- `tag`: identificador de deduplicação/substituição para `showNotification(title, { body, tag, data: { url, type } })`.
- `type`: `'NOVA_ATIVIDADE' | 'AVISO_GERAL' | 'LEMBRETE_VESPERA' | 'TESTE'`.

### 4. Disparo Automático e Cron de Lembretes de Véspera
- `POST /api/turmas/eventos`: dispara push `NOVA_ATIVIDADE` de forma assíncrona via `waitUntil` (segmentado por turma e subgrupo A/B, excluindo o autor).
- `POST /api/avisos`: dispara push `AVISO_GERAL` de forma assíncrona via `waitUntil` (`Urgency: high` quando `badgeDestaque === 'Urgente'`, excluindo o autor).
- **Cron Trigger diário (`0 22 * * *` — 22:00 UTC / 19:00 BRT):** envia `LEMBRETE_VESPERA` de forma idempotente (`notificacao_lembretes_enviados`) para eventos entre `+2h` e `+28h`, pulando automaticamente alunos que já concluíram a tarefa no checklist pessoal.

### 5. Nota Operacional de Deploy (Chaves VAPID no Cloudflare Workers)
1. Gerar par de chaves VAPID P-256 (uma única vez):
   ```bash
   npx web-push generate-vapid-keys
   ```
2. Configurar os 3 secrets no Cloudflare Workers (dentro da pasta `/backend`):
   ```bash
   npx wrangler secret put VAPID_PUBLIC_KEY
   npx wrangler secret put VAPID_PRIVATE_KEY
   npx wrangler secret put VAPID_SUBJECT
   ```
   *(Para `VAPID_SUBJECT`, utilize `mailto:contato@prumo.app` ou uma URL `https://` oficial — obrigatório pela RFC 8292 e pela Apple APNs).*
3. Garantir que `SUPABASE_SERVICE_ROLE_KEY` também permaneça configurada nos secrets do Worker.

---

### Checklist para o Frontend (Ações Recomendadas para a Frontend AI):
- [x] Criar cliente de API `notificationApi.ts` e hooks TanStack Query (`useNotificationConfig`, `useRegisterPushSubscription`, `useDeletePushSubscription`, `useUpdateNotificationPreferences`, `useSendTestPush`) consumindo `/api/notificacoes/*` e os tipos de `@shared/types/notification.types`.
- [x] Atualizar o Service Worker (PWA `injectManifest` ou `custom-sw`) para tratar os eventos `push` (parseando `WebPushPayloadDTO`) e `notificationclick` (abrindo/focando a rota interna segura `url` começando com `/app/`).
- [x] Implementar a UI de configuração de notificações e preferências granulares (toggles para `novasAtividades`, `avisosGerais`, `lembretesVespera`, `votacoes`, `oportunidades`, além de botão "Ativar neste dispositivo", "Testar notificação" e aviso contextual de instalação PWA no iOS Safari quando `!isPwaStandalone`).
- [x] Converter `vapidPublicKey` (base64url) para `Uint8Array` (`applicationServerKey`) ao invocar `registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })`, enviando `endpoint`, `p256dh`, `auth`, `plataforma`, `isPwaStandalone` e `userAgent` para `POST /api/notificacoes/subscriptions`.
- [x] Tratar graciosamente o estado `config.configured === false` exibindo aviso amigável (sem quebrar a interface e sem usar `alert`/`confirm` nativos ou emojis).

---

## 🟢 Concluído: Fase 1 (Etapa 2) — SSOT de Anexos (14 Formatos + Magic Bytes), Múltiplos Anexos no Mural, Download Multiplataforma, `dataReferencia` em Eventos e Cron de Auto-Expurgo

**Data/Contexto:** Expansão segura de anexos (14 formatos oficiais com validação binária de Magic Bytes), unificação de múltiplos anexos no Mural Geral (`avisos_gerais_anexos`), suporte a download real multiplataforma (`Content-Disposition: attachment` vs `inline`), campo opcional `dataReferencia` nos eventos de turma (com interseção de intervalo na consulta por período) e ativação do Cron Trigger diário no Cloudflare Worker para expurgo multi-bucket.

### 1. Constantes SSOT de Anexos (`@shared/constants/attachments` / `@shared/constants`)
- `MAX_ATTACHMENT_BYTES`: `5242880` (5 MB individual e cumulativo por evento e por aviso).
- `ALLOWED_ATTACHMENT_MIME_TYPES`: 14 MIME types oficiais (imagens JPEG/PNG/WEBP, PDF, Word `.docx`/`.doc`, PowerPoint `.pptx`/`.ppt`, Excel/CSV `.xlsx`/`.xls`/`.csv`, Texto `.txt`, Compactados `.zip`).
- `ALLOWED_ATTACHMENT_EXTENSIONS_BY_MIME` e `ALLOWED_ATTACHMENT_EXTENSIONS`.
- `INLINE_SAFE_ATTACHMENT_MIME_TYPES`: apenas `image/jpeg`, `image/png`, `image/webp` e `application/pdf`.
- `ATTACHMENT_ACCEPT_ATTRIBUTE`: string pronta para `<input type="file" accept={ATTACHMENT_ACCEPT_ATTRIBUTE} />`.
- Helpers: `isAllowedAttachmentMimeType`, `getFileExtension`, `isExtensionCompatibleWithMime`, `isInlineSafeAttachmentMimeType`.
- **Segurança Backend (`fileSecurity.ts`):** Validação de Magic Bytes no `ArrayBuffer` e sanitização de nome de arquivo ativas em todos os uploads (rejeita `.svg`, `.html`, `.js`, executáveis e binários disfarçados com `400 VALIDATION_ERROR`).

### 2. Novos Campos em DTOs e Schemas Compartilhados (`/shared`)
1. **`EventDTO`, `CreateEventPayload`, `UpdateEventPayload` (`@shared/types/event.types`):**
   - Novo campo `dataReferencia?: string | null` (ISO 8601 UTC; API sempre retorna `string | null`).
   - Em `createEventSchema` e `updateEventSchema` (`@shared/schemas/eventSchema`): `dataReferencia` opcional/nullable com validação temporal `dataReferencia <= dataHoraLimite`.
   - Em `GET /api/turmas/eventos`: retorna eventos cuja `data_hora_limite` está entre `startDate` e `endDate` **OU** cujo intervalo `[data_referencia, data_hora_limite]` intersecta `[startDate, endDate]`.
2. **`NoticeDTO` e `NoticeAttachmentDTO` (`@shared/types/notice.types`):**
   - Novo campo `anexos: NoticeAttachmentDTO[]` (`id`, `avisoId`, `nomeArquivo`, `storagePath`, `tamanhoBytes`, `mimeType`, `downloadUrl?`, `createdAt`) ordenados por `createdAt ASC`.
   - Mantido `imagemUrl?: string | null` e rotas legadas (`/api/avisos/:id/imagem`) para zero downtime durante a transição.
3. **`AttachmentDownloadResponseDTO` (`@shared/types/api.types`) e `attachmentDownloadQuerySchema` (`@shared/schemas/attachmentSchema`):**
   - Query param opcional: `?disposition=inline|attachment` (padrão `inline`).
   - Novo formato de retorno em `data`:
     ```json
     {
       "downloadUrl": "https://...signed...",
       "forceDownloadUrl": "https://...signed...&download=arquivo.pdf",
       "nomeArquivo": "arquivo.pdf",
       "mimeType": "application/pdf"
     }
     ```
   - **Regra de segurança:** Apenas imagens (`image/jpeg`, `image/png`, `image/webp`) e PDF (`application/pdf`) usam `inline` em `downloadUrl`; todos os outros tipos (Office, TXT, CSV, ZIP) forçam `Content-Disposition: attachment` em ambos os links.

### 3. Novas Rotas e Rotas Atualizadas
- `POST /api/avisos/:id/anexos` (`ADMIN`, `multipart/form-data`, campo `file` ou `anexo`, cota cumulativa de 5 MB por aviso) -> retorna `201` com `ApiResponse<NoticeAttachmentDTO>`.
- `DELETE /api/avisos/:id/anexos/:anexoId` (`ADMIN`) -> remove do bucket `mural-anexos` e do banco (e limpa colunas legadas `imagem_url`/`imagem_storage_path` caso coincidam).
- `GET /api/avisos/:id/anexos/:anexoId/download?disposition=inline|attachment` (qualquer usuário autenticado) -> retorna `200` com `ApiResponse<AttachmentDownloadResponseDTO>` (validade 1h).
- `GET /api/turmas/eventos/:id/anexos/:anexoId/download?disposition=inline|attachment` (membro da turma ou `ADMIN`) -> atualizado para retornar `ApiResponse<AttachmentDownloadResponseDTO>`.
- `POST /api/admin/manutencao/expurgar-anexos` (`ADMIN`) -> atualizado para usar a RPC multi-bucket `expurgar_anexos_sistema()`.

### 4. Nota Operacional de Deploy (Cloudflare Workers Cron Trigger)
- O Cron Trigger diário (`0 6 * * *` — 06:00 UTC / 03:00 BRT) foi configurado em `backend/wrangler.toml` e implementado no handler `scheduled` em `backend/src/index.ts`.
- **Ação obrigatória no deploy em produção:** configurar o segredo `SUPABASE_SERVICE_ROLE_KEY` no Cloudflare Workers via:
  ```bash
  npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
  ```
  Sem essa variável, o Worker sobe normalmente, mas o Cron Trigger registrará aviso estruturado e pulará o expurgo automático até que o secret seja configurado.

---

### Checklist para o Frontend (Ações Recomendadas para a Frontend AI):
- [x] Substituir listas hardcoded de MIME types/extensões no Frontend pelas constantes SSOT de `@shared/constants/attachments` (`MAX_ATTACHMENT_BYTES`, `ATTACHMENT_ACCEPT_ATTRIBUTE`, `isExtensionCompatibleWithMime`, `isInlineSafeAttachmentMimeType`).
- [x] Atualizar o helper de download (`downloadHelper.ts` / `eventApi.ts`) para consumir o novo contrato `AttachmentDownloadResponseDTO` (`downloadUrl`, `forceDownloadUrl`, `nomeArquivo`, `mimeType`) e query `?disposition=inline|attachment`, usando `forceDownloadUrl` nos botões de "Baixar" para garantir download real multiplataforma (inclusive iOS/Android).
- [x] No formulário e visualização de Eventos (`EventForm.tsx`, `EventModal.tsx`, `CalendarPage.tsx`, `mockEvents.ts`), adicionar suporte ao campo opcional `dataReferencia` (data de início/referência <= data limite) e exibir a faixa/referência quando preenchida.
- [x] No Mural Geral (`NoticeFormModal.tsx`, `NoticeModal.tsx`, `MuralPage.tsx`, `MuralManagementSection.tsx`, `noticeApi.ts`), implementar upload, listagem, visualização/download e exclusão de múltiplos anexos consumindo `POST/DELETE /api/avisos/:id/anexos` e `GET /api/avisos/:id/anexos/:anexoId/download` (lendo `notice.anexos`, mantendo fallback visual para `notice.imagemUrl` se necessário).
- [x] Garantir renderização de ícones profissionais (Lucide React) para todos os 14 formatos suportados (imagens, PDF, Word, PowerPoint, Excel/CSV, TXT, ZIP).

---

## 🟢 Concluído: Checklist de Tarefas e Subgrupos de Turma (A/B)

**Data/Contexto:** Implementação do sistema de checklist individual de tarefas para alunos e divisão da turma em subgrupos (`GERAL`, `TURMA_A`, `TURMA_B`). Permite que alunos alternem o status de conclusão de cada tarefa de forma idempotente e que líderes/administradores direcionem eventos e atividades para a turma toda ou para um subgrupo específico.

### 1. Novos Endpoints e Rotas Atualizadas

#### A. Atualização do Subgrupo do Aluno
- **Rota:** `PATCH /api/me/subgrupo`
- **Autorização:** Usuário autenticado (`authMiddleware`).
- **Headers:** `Content-Type: application/json`
- **Payload (`updateSubgrupoSchema`):**
  ```json
  {
    "subgrupo": "TURMA_A"
  }
  ```
  *Valores permitidos:* `'GERAL' | 'TURMA_A' | 'TURMA_B'`.
- **Envelope de Resposta (`ApiResponse<UserProfileDTO>`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "uuid",
      "nome": "Wallace Moreira",
      "email": "aluno@etec.sp.gov.br",
      "role": "ALUNO",
      "onboardingConcluido": true,
      "termosAceitosEm": "2026-10-31T00:00:00.000Z",
      "subgrupoTurma": "TURMA_A",
      "turma": {
        "id": "uuid-da-turma",
        "nomeOficial": "3º MTEC Desenvolvimento de Sistemas",
        "codigoConvite": "DEV2026",
        "ano": "3º Ano",
        "curso": "Desenvolvimento de Sistemas",
        "turno": "Tarde",
        "localSala": "Laboratório 04"
      }
    }
  }
  ```

#### B. Toggle de Conclusão de Tarefa (Checklist do Aluno)
- **Rota:** `POST /api/turmas/eventos/:id/toggle-conclusao`
- **Autorização:** Qualquer usuário autenticado pertencente à turma do evento (ou Administrador Geral).
- **Parâmetro de Rota:** `:id` (UUID do evento).
- **Comportamento (Idempotente):**
  - Se a tarefa já estiver marcada como concluída pelo usuário, o registro é removido e retorna `{ "concluida": false }`.
  - Se a tarefa não estiver concluída, o registro é criado e retorna `{ "concluida": true }`.
- **Envelope de Resposta (`ApiResponse<{ concluida: boolean }>`):**
  ```json
  {
    "success": true,
    "data": {
      "concluida": true
    }
  }
  ```

---

### 2. Contratos Compartilhados Atualizados (`/shared`)

1. **`UserProfileDTO` (`@shared/types/user.types.ts`):**
   - Nova propriedade `subgrupoTurma: SubgrupoTurma` (`'GERAL' | 'TURMA_A' | 'TURMA_B'`).
2. **`EventDTO` (`@shared/types/event.types.ts`):**
   - Nova propriedade `grupoDestinatario?: GrupoDestinatario` (`'TODOS' | 'TURMA_A' | 'TURMA_B'`).
   - Nova propriedade `concluida?: boolean` (calculada dinamicamente com base no usuário autenticado).
3. **`CreateEventPayload` e `UpdateEventPayload` (`@shared/types/event.types.ts`):**
   - Campo opcional `grupoDestinatario?: GrupoDestinatario`.
4. **Schemas Zod (`@shared/schemas`):**
   - `updateSubgrupoSchema` exportado em `@shared/schemas/userSchema`.
   - `createEventSchema` inclui `grupoDestinatario: z.enum(['TODOS', 'TURMA_A', 'TURMA_B']).default('TODOS')`.
   - `updateEventSchema` inclui `grupoDestinatario: z.enum(['TODOS', 'TURMA_A', 'TURMA_B']).optional()`.

---

### Checklist para o Frontend (Ações Recomendadas para a Frontend AI):
- [x] No perfil do usuário / configurações ou cabeçalho, permitir que o aluno selecione seu subgrupo de turma (`GERAL`, `TURMA_A` ou `TURMA_B`) consumindo `PATCH /api/me/subgrupo`.
- [x] Nos cards de atividades / calendário de tarefas (`EventCard.tsx`, `EventModal.tsx`, etc.), adicionar checkbox interativo para marcar/desmarcar tarefa concluída consumindo `POST /api/turmas/eventos/:id/toggle-conclusao`.
- [x] Aplicar feedback visual de tarefa concluída (ex: texto tachado, opacidade reduzida ou badge verde de "Concluída") baseado na propriedade `event.concluida`.
- [x] No formulário de criação/edição de eventos (`EventForm.tsx`), incluir seletor de grupo destinatário (`TODOS`, `TURMA_A`, `TURMA_B`), com valor padrão `TODOS`.
- [x] No calendário/lista de tarefas, exibir badge identificador quando a tarefa for destinada especificamente para `Turma A` ou `Turma B`, e permitir filtrar tarefas de acordo com o subgrupo do aluno (`user.subgrupoTurma`).

---

## 🟢 Concluído: Suporte a Planilhas Excel (.xlsx, .xls) e CSV nos Anexos de Atividades

**Data/Contexto:** Liberação dos formatos de planilha e tabelas nos anexos físicos de atividades da turma (`POST /api/turmas/eventos/:id/anexos`). A migration do Supabase Storage expandiu os MIME types permitidos no bucket `eventos-anexos`, e o backend agora valida e protege esses arquivos contra spoofing de extensões, preservando o teto de 5 MB por arquivo e a cota cumulativa de 5 MB por evento.

### 1. Formatos e MIME Types Habilitados
- **Excel Moderno (`.xlsx`):** `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- **Excel Legado (`.xls`):** `application/vnd.ms-excel`
- **Tabelas Separadas por Vírgula (`.csv`):** `text/csv`
- *(Formatos já existentes mantidos: `.pdf`, `.jpeg`, `.jpg`, `.png`, `.webp`)*

### 2. Validações e Regras de Backend
- **Teto Individual e Cumulativo:** Máximo de 5 MB (`5242880` bytes) por arquivo e cota cumulativa por atividade.
- **Validação Anti-Spoofing:** A extensão do arquivo é validada contra o MIME type declarado. Arquivos `.xlsx`, `.xls` ou `.csv` com MIME incompatível são rejeitados com `HTTP 400 VALIDATION_ERROR`.
- **Download e Preview Seguro:** O endpoint de download (`GET /api/turmas/eventos/:id/anexos/:anexoId/download`) gera URLs assinadas com 1 hora de validade diretamente do Supabase Storage.

---

### Checklist para o Frontend (Ações Recomendadas para a Frontend AI):
- [x] No componente de formulário de eventos (`EventForm.tsx` / `EventModal.tsx`), atualizar o atributo `accept` do input de arquivo para incluir `.xlsx,.xls,.csv` e os respectivos MIME types:
  ```tsx
  accept=".pdf,.jpg,.jpeg,.png,.webp,.xlsx,.xls,.csv,application/pdf,image/jpeg,image/png,image/webp,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
  ```
- [x] Atualizar o texto de ajuda/instrução no upload de anexos para informar que planilhas Excel (.xlsx, .xls) e arquivos CSV agora são aceitos (junto com PDFs e imagens, até 5 MB).
- [x] Atualizar a validação client-side pré-upload para reconhecer as novas extensões e MIME types de planilhas.
- [x] Nos cards de exibição de anexos (`AttachmentList.tsx`, `EventCard.tsx`, etc.), renderizar o ícone de planilha (ex: `FileSpreadsheet` ou `Sheet` do Lucide React) quando o arquivo possuir extensão `.xlsx`, `.xls`, `.csv` ou MIME type correspondente.

---

## 🟢 Concluído: Suporte a Imagem de Destaque e Links nos Avisos do Mural Geral

**Data/Contexto:** Expansão das capacidades do Mural Geral (`avisos_gerais`), permitindo que administradores anexem cartazes/imagens de destaque (com expurgo físico automático no bucket privado `mural-anexos`) e incluam até 2 links externos institucionais por comunicado.

### 1. Novos Endpoints do Mural de Avisos

#### A. Upload da Imagem de Destaque
- **Rota:** `POST /api/avisos/:id/imagem`
- **Autorização:** Apenas `ADMIN` (`requireRole(['ADMIN'])`).
- **Headers:** `Content-Type: multipart/form-data` (máximo de 5 MB).
- **Body:** Campo `file` ou `imagem` contendo a imagem (formatos permitidos: `image/jpeg`, `image/png`, `image/webp`).
- **Comportamento:**
  - Valida o tamanho do arquivo (máx 5 MB) e tipo MIME com extensão correspondente.
  - Se o aviso já possuía uma imagem anterior, a imagem antiga é expurgada do storage antes de salvar a nova.
  - Gera uma URL assinada (24 horas) e atualiza o registro no banco de dados.
- **Envelope de Resposta (`ApiResponse<NoticeDTO>`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "uuid",
      "titulo": "Semana Acadêmica de Tecnologia",
      "mensagem": "Confira a programação completa...",
      "remetente": "Diretoria ETEC",
      "badgeDestaque": "Evento",
      "dataPostagem": "2026-11-01T00:00:00.000Z",
      "links": [
        {
          "titulo": "Cronograma Oficial",
          "url": "https://etec.sp.gov.br/semana-tec"
        }
      ],
      "imagemUrl": "https://...supabase.co/storage/v1/object/sign/mural-anexos/avisos/...?token=..."
    }
  }
  ```

#### B. Remoção da Imagem de Destaque
- **Rota:** `DELETE /api/avisos/:id/imagem`
- **Autorização:** Apenas `ADMIN` (`requireRole(['ADMIN'])`).
- **Comportamento:** Remove fisicamente o arquivo do bucket privado `mural-anexos` e define `imagem_storage_path` e `imagem_url` como `null` no banco de dados.
- **Envelope de Resposta (`ApiResponse<NoticeDTO>`):**
  Retorna o `NoticeDTO` atualizado com `imagemUrl: null`.

---

### 2. Atualizações em Contratos Compartilhados (`/shared`)

1. **`NoticeDTO` (`@shared/types/notice.types.ts`):**
   - Adicionada a propriedade `links: Array<{ titulo: string; url: string }>`.
   - Adicionada a propriedade `imagemUrl?: string | null` (URL assinada pronta para uso em tags `<img>`).
2. **`CreateNoticePayload` e `UpdateNoticePayload` (`@shared/types/notice.types.ts`):**
   - Adicionada a propriedade opcional `links?: Array<{ titulo: string; url: string }>`.
3. **Schemas Zod (`@shared/schemas/noticeSchema.ts`):**
   - Exportado `noticeLinkSchema`:
     ```typescript
     export const noticeLinkSchema = z.object({
       titulo: z.string().trim().min(1).max(100),
       url: safeHttpUrlSchema('A URL do link'), // Exige https:// ou http://
     });
     ```
   - `createNoticeSchema` e `updateNoticeSchema` agora validam `links: z.array(noticeLinkSchema).max(2).default([])`.
4. **Moderação Semântica nos Avisos:**
   - Criação (`POST /api/avisos`) e edição (`PUT /api/avisos/:id`) agora passam pela moderação inteligente em duas camadas (Filtro Local + Gemini 3.5 Flash Lite) cobrindo título, mensagem e links.

---

### Checklist para o Frontend (Ações Recomendadas para a Frontend AI):
- [x] No modal de criação/edição de avisos (`NoticeFormModal.tsx`), adicionar seção para inserção de até 2 links externos institucionais (campos `titulo` e `url`).
- [x] No modal de criação/edição de avisos (`NoticeFormModal.tsx`), adicionar campo para upload da imagem de destaque do comunicado (máx 5 MB, JPEG/PNG/WEBP) consumindo `POST /api/avisos/:id/imagem` e botão para remover imagem consumindo `DELETE /api/avisos/:id/imagem`.
- [x] No card do Mural Geral (`NoticeCard.tsx` / `MuralPage.tsx`), renderizar a imagem de destaque quando `imagemUrl` estiver presente, além dos botões/chips dos links externos adicionados.
- [x] No painel de administração (`MuralManagementSection.tsx`), exibir indicador de imagem/links nos itens da listagem.

---

## 🟢 Concluído: Histórico de Atividades e Moderação Inteligente em Duas Camadas

**Data/Contexto:** Disponibilização da rota paginada de gestão de atividades (`GET /api/turmas/eventos/gestao`) para permitir que líderes e administradores consultem todo o histórico de eventos sem restrição de 45 dias, além de sistema de moderação de conteúdo em duas camadas (Filtro Local + Gemini 1.5 Flash) com código de erro `CONTENT_POLICY_VIOLATION` (HTTP 422).

### 1. Novo Endpoint: Gestão e Histórico Completo de Eventos
- **Rota:** `GET /api/turmas/eventos/gestao`
- **Autorização:** Apenas `LIDER` da respectiva turma ou `ADMIN` geral (`requireRole(['LIDER', 'ADMIN'])`).
- **Query Parameters (`listAdminEventsQuerySchema`):**
  - `page`: Número da página (inteiro >= 1, padrão: 1).
  - `limit`: Itens por página (inteiro de 1 a 20, padrão: 5).
  - `turmaId`: UUID opcional (exclusivo para `ADMIN` moderar turmas específicas; líderes consultam sua própria turma automaticamente).
- **Ordenação:** Estritamente descendente por data limite (`data_hora_limite DESC`), exibindo as atividades mais recentes/futuras primeiro e as mais antigas depois.
- **Envelope de Resposta (`ApiResponse<EventDTO[]>` com Paginação):**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "uuid",
        "materia": "História",
        "categoria": "Prova",
        "dataHoraLimite": "2026-11-10T14:00:00.000Z",
        "descricao": "Capítulo 4 e 5",
        "anexoUrl": null,
        "links": [],
        "anexos": []
      }
    ],
    "meta": {
      "pagination": {
        "page": 1,
        "limit": 5,
        "total": 14,
        "totalPages": 3
      }
    }
  }
  ```

### 2. Moderação de Conteúdo em Duas Camadas (com Justificativa Dinâmica)
- **Operações Cobertas:**
  - `POST /api/turmas/eventos` e `PUT /api/turmas/eventos/:id` (criação e edição de tarefas/eventos)
  - `POST /api/turmas/links` e `PUT /api/turmas/links/:id` (criação e edição de links úteis)
- **1ª Camada (Filtro Local Síncrono):** Validação em memória (< 1ms) com regexes normalizadas contra termos ofensivos, assédio, calúnias, termos de ódio, conteúdo adulto e camuflagens de símbolos em português.
- **2ª Camada (Moderação Semântica com Gemini 3.5 Flash Lite):** Análise contextual e semântica com inteligência artificial para detecção de assédio velado, phishing e links maliciosos. Possui fail-safe resiliente (não bloqueia requisição em caso de falha externa do Google).
- **Código de Erro Retornado e Justificativa Dinâmica:**
  - `HTTP 422 UNPROCESSABLE_ENTITY`
  - O campo `message` agora transporta a justificativa dinâmica e educativa identificada, pronta para exibição direta na UI do usuário:
  ```json
  {
    "success": false,
    "code": "CONTENT_POLICY_VIOLATION",
    "message": "Publicação bloqueada pela moderação escolar (termo detectado: \"palavra\"). Por favor, revise o vocabulário."
  }
  ```
  *(Ou, quando reprovado pela IA Gemini)*:
  ```json
  {
    "success": false,
    "code": "CONTENT_POLICY_VIOLATION",
    "message": "Publicação bloqueada pela moderação escolar: A descrição contém linguagem depreciativa e agressiva."
  }
  ```

### 3. Endpoint de Atualização de Links Úteis
- **Rota:** `PUT /api/turmas/links/:id`
- **Autorização:** Apenas `LIDER` da respectiva turma ou `ADMIN`.
- **Payload:** `{ "titulo": string, "urlLink": string }` validado por `createLinkSchema`.
- **Resposta:** `HTTP 200 OK` com `ApiResponse<LinkDTO>`.

---

### Checklist para o Frontend (Ações Recomendadas para a Frontend AI):
- [x] Contratos `@shared/schemas/eventSchema` (`listAdminEventsQuerySchema`, `ListAdminEventsQuery`) e `@shared/types/api.types` (`CONTENT_POLICY_VIOLATION`) exportados.
- [x] No Painel do Líder (`ClassAdminPage.tsx` / `EventList.tsx`), substituir a listagem por intervalo pela consulta paginada via `GET /api/turmas/eventos/gestao?page=1&limit=5`.
- [x] Implementar controles de paginação (Anterior/Próxima ou números de página) utilizando `meta.pagination` (`page`, `totalPages`, `total`).
- [x] Mapear o código de erro `CONTENT_POLICY_VIOLATION` no dicionário de erros (`errorMessages.ts` ou handler da UI).
- [x] No tratamento de erro visual (formulários de eventos e links), priorizar a exibição da propriedade `err.message` retornada pela API (quando código `CONTENT_POLICY_VIOLATION`), para que o usuário veja a justificativa dinâmica detalhada (termo detectado ou motivo da IA).
- [ ] (Opcional) Implementar edição inline ou modal de edição de Links Úteis consumindo `PUT /api/turmas/links/:id`.

---

## 🟢 Concluído: Hardening Pré-Lançamento (Segurança, Validação e Performance)

**Data/Contexto:** Implementação do pacote de proteções derivado da auditoria pré-lançamento do MVP, incluindo mitigação de Stored XSS em URLs, validação estrita de query params (`turmaId`), proteção contra OOM e spoofing de anexos, e eliminação de queries redundantes.

### Contratos e Validações Atualizadas:
1. **Validação Estrita de URLs (Mitigação de XSS):**
   - Os schemas `@shared/schemas/linkSchema` (`createLinkSchema.urlLink`, `linkSchema.url`) e `@shared/schemas/eventSchema` (`eventLinkSchema.url`, `createEventSchema.anexoUrl`) agora exigem explicitamente protocolo `http://` ou `https://`. Esquemas perigosos como `javascript:` ou `data:` são rejeitados com `400 VALIDATION_ERROR`.
2. **Mural de Avisos:**
   - Schemas de avisos (`createNoticeSchema`, `updateNoticeSchema`) agora aplicam `.trim()` no título e na mensagem, impedindo o envio de strings em branco ou compostas apenas por espaços.
3. **Query Parameter `turmaId`:**
   - As rotas `GET /api/turmas/links`, `POST /api/turmas/links` e `POST /api/turmas/eventos` agora contam com o validador `classIdQuerySchema`. Caso um administrador envie `?turmaId=...`, o valor deve obrigatoriamente ser um UUID válido (evitando erro 500 no banco).
4. **Upload de Anexos (`POST /api/turmas/eventos/:id/anexos`):**
   - O payload multipart é pré-validado via cabeçalho `Content-Length` (teto de 5 MB + margem multipart).
   - A extensão do arquivo deve ser estritamente compatível com o MIME Type declarado (`.pdf` para PDF, `.jpg`/`.jpeg` para JPEG, `.png` para PNG, `.webp` para WEBP).
5. **Tratamento de Payload JSON:**
   - Requisições com JSON sintaticamente malformado agora retornam `HTTP 400 VALIDATION_ERROR` com mensagem explicativa em vez de estourar erro 500.

### Checklist para o Frontend:
- [x] Contratos compartilhados em `@shared/schemas` sincronizados e compatíveis (0 erros no typecheck).
- [x] Garantir que inputs de URL em formulários continuem enviando URLs com protocolo `https://` ou `http://`.
- [x] Assegurar que ao fazer upload de anexo, a extensão do arquivo coincida com seu tipo MIME (`.pdf`, `.png`, `.jpg`, `.webp`).

---

## 🟢 Concluído: Consentimento LGPD no Onboarding (`termos_aceitos_em`) e Exposição no DTO (/api/me)

**Data/Contexto:** Persistência do timestamp UTC em `termos_aceitos_em` na conclusão do Onboarding (`PUT /api/me/profile`), garantindo valor pericial probatório no servidor, e exposição do campo `termosAceitosEm?: string | null` no `UserProfileDTO` (`GET /api/me`).

### Contrato e Disponibilidade:
- `UserProfileDTO` (`@shared/types`):
  - `termosAceitosEm?: string | null` (ISO 8601 UTC ou `null` caso ainda não aceito/onboarding pendente).
- `PUT /api/me/profile`:
  - O backend grava automaticamente `termos_aceitos_em = new Date().toISOString()` ao receber a conclusão do onboarding junto com `onboarding_concluido = true`.
  - Retorna `ApiResponse<UserProfileDTO>` já com `termosAceitosEm` preenchido.
- `GET /api/me`:
  - Retorna `ApiResponse<UserProfileDTO>` contendo `termosAceitosEm`.

### Checklist para o Frontend:
- [x] Contrato tipado em `@shared/types/user.types.ts`.
- [ ] (Opcional/Informativo) Exibir data/hora de aceite dos termos caso necessário na tela de perfil ou configurações.

---

## 🟢 Concluído: Anexos no Supabase Storage, Links Externos de Atividades e Auto-Expurgo (/api/turmas/eventos)

**Data/Contexto:** Endpoints da API REST para suporte a até 2 links externos em atividades (`links`), upload e download de múltiplos anexos físicos no Supabase Storage (`/api/turmas/eventos/:id/anexos`) com cota cumulativa de 5 MB, e rotina de auto-expurgo de 7 dias (`POST /api/admin/manutencao/expurgar-anexos`).

### 1. Endpoints Disponíveis:

1. **Listar e Criar Eventos com Links e Anexos:** `GET /api/turmas/eventos` e `POST /api/turmas/eventos`
   - O `EventDTO` agora retorna automaticamente os campos:
     - `links: EventLinkDTO[]`: Array de até 2 links externos (`{ titulo: string; url: string }`).
     - `anexos: EventAttachmentDTO[]`: Array de anexos físicos vinculados à atividade.
   - Cada item (`EventAttachmentDTO`) possui:
     - `id: string` (UUID)
     - `eventoId: string` (UUID)
     - `turmaId: string` (UUID)
     - `nomeArquivo: string`
     - `storagePath: string`
     - `tamanhoBytes: number`
     - `mimeType: string`
     - `createdAt: string` (ISO 8601 UTC)
   - Na criação (`POST`) e atualização (`PUT`), envie `links: [{ titulo: "...", url: "..." }]` (máx. 2).

2. **Consultar Evento Individual por ID:** `GET /api/turmas/eventos/:id`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Membro da mesma turma (`ALUNO`, `LIDER`) ou Administrador Geral (`ADMIN`).
   - Parâmetro `:id`: UUID válido da atividade/evento.
   - Retorno de Sucesso: `HTTP 200 OK` com `ApiResponse<EventDTO>`.
   - Erros da API:
     - `404 NOT_FOUND` com `code: "NOT_FOUND"`: Evento não encontrado.
     - `403 FORBIDDEN` com `code: "FORBIDDEN"`: Usuário não pertence à turma do evento.

3. **Upload de Anexo Físico:** `POST /api/turmas/eventos/:id/anexos`
   - Content-Type: `multipart/form-data`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Apenas `LIDER` da turma ou Administrador Geral (`ADMIN`).
   - Parâmetro `:id`: UUID da atividade/evento.
   - Body: Form-data com o arquivo no campo `file` (ou `anexo`).
   - Validações:
     - MIME Types permitidos: `application/pdf`, `image/jpeg`, `image/png`, `image/webp`.
     - Tamanho máximo por arquivo: 5 MB (`5.242.880 bytes`).
     - Cota cumulativa por atividade: A soma dos bytes de todos os anexos já existentes + novo arquivo não pode exceder 5 MB. Caso ultrapasse, retorna `400 BAD_REQUEST` com `code: "ATTACHMENT_LIMIT_EXCEEDED"`.
   - Retorno de Sucesso: `HTTP 201 CREATED`
     ```typescript
     {
       success: true,
       data: EventAttachmentDTO
     }
     ```

3. **Excluir Anexo Individual:** `DELETE /api/turmas/eventos/:id/anexos/:anexoId`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Apenas `LIDER` da turma ou Administrador Geral (`ADMIN`).
   - Parâmetros: `:id` (UUID do evento) e `:anexoId` (UUID do anexo).
   - Retorno de Sucesso: `HTTP 200 OK`
     ```typescript
     {
       success: true,
       data: {
         message: "Anexo excluído com sucesso."
       }
     }
     ```

4. **Obter URL Segura para Download / Visualização:** `GET /api/turmas/eventos/:id/anexos/:anexoId/download`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Qualquer membro matriculado na turma (`ALUNO`, `LIDER`) ou Administrador Geral (`ADMIN`).
   - Retorno de Sucesso: `HTTP 200 OK`
     ```typescript
     {
       success: true,
       data: {
         downloadUrl: string // URL assinada temporária (validade de 1 hora)
       }
     }
     ```

5. **Manutenção - Auto-Expurgo de Anexos Expirados:** `POST /api/admin/manutencao/expurgar-anexos`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Restrito a Administrador Geral (`ADMIN`).
   - Retorno de Sucesso: `HTTP 200 OK`
     ```typescript
     {
       success: true,
       data: {
         message: string,
         expurgatedCount: number
       }
     }
     ```

---

### Ações Exigidas para o Frontend:

- [x] **Adoção dos Contratos e Schemas (@shared):**
  - [x] Importar `EventLinkDTO`, `EventAttachmentDTO`, `EventDTO` de `@shared/types`:
    ```typescript
    import { EventDTO, EventLinkDTO, EventAttachmentDTO } from '@shared/types';
    ```
  - [x] Importar `eventLinkSchema`, `attachmentParamSchema` de `@shared/schemas/eventSchema`:
    ```typescript
    import { eventLinkSchema, attachmentParamSchema } from '@shared/schemas/eventSchema';
    ```

- [x] **Integração no Formulário de Eventos / Atividades (`EventForm.tsx`):**
  - [x] Adicionar suporte a inclusão/remoção dinâmica de até 2 links externos com campos de título e URL.
  - [x] Substituir o upload legado ou integrar o novo fluxo de anexos físicos via multipart (`POST /api/turmas/eventos/:id/anexos`).
  - [x] Exibir barra ou indicador visual de cota de armazenamento consumida pelo evento (ex: "X MB de 5 MB utilizados").
  - [x] Tratar erro `ATTACHMENT_LIMIT_EXCEEDED` alertando o usuário de forma amigável quando a cota cumulativa for atingida.

- [x] **Visualização de Atividades e Ações de Anexos (`EventList.tsx`, `EventDetailsModal`):**
  - [x] Renderizar links externos com botão/ícone para abrir em nova aba (`target="_blank" rel="noopener noreferrer"`).
  - [x] Listar anexos com nome do arquivo, tamanho formatado (KB/MB) e botões de ação:
    - [x] Ação de download/visualização: Consumir `GET /api/turmas/eventos/:id/anexos/:anexoId/download` e abrir o `downloadUrl`.
    - [x] Ação de exclusão (visível apenas para Líder e Admin): Consumir `DELETE /api/turmas/eventos/:id/anexos/:anexoId` com modal customizado de confirmação.

---

## 🟢 Concluído: Gestão e Exclusão de Turmas Ativas no Admin (/api/admin/turmas) e Modo God


**Data/Contexto:** Endpoints da API REST para listagem paginada e exclusão de turmas ativas pelo Administrador Geral (`/api/admin/turmas`), além de suporte a inspeção de membros via `turmaId` na listagem de membros (`/api/turmas/membros`) para o Modo God.

### 1. Endpoints Disponíveis:

1. **Listar Turmas Ativas:** `GET /api/admin/turmas`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Restrito a Administradores Gerais (`ADMIN`).
   - Query Params:
     - `page`: número inteiro `>= 1` (default: `1`).
     - `limit`: número inteiro entre `1` e `50` (default: `5`).
   - Retorno de Sucesso: `HTTP 200 OK`
     ```typescript
     {
       success: true,
       data: ActiveClassDTO[], // Array de turmas ativas ordenadas por dataCriacao DESC
       meta: {
         pagination: {
           page: number,
           limit: number,
           total: number,
           totalPages: number
         }
       }
     }
     ```
   - Cada item (`ActiveClassDTO`) possui:
     - `id: string` (UUID)
     - `nomeOficial: string`
     - `codigoConvite: string`
     - `ano: "1º" | "2º" | "3º"`
     - `curso: string`
     - `turno: "Manhã" | "Tarde" | "Noite" | "Integral"`
     - `localSala: string | null`
     - `dataCriacao: string` (ISO 8601 UTC)
     - `activeMembers: number` (contagem de membros matriculados na sala)
     - *(Campos de conveniência/compatibilidade: `name?: string; shift?: TurnoTurma; createdAt?: string;`)*

2. **Detalhes da Turma Ativa:** `GET /api/admin/turmas/:id`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Restrito a Administradores Gerais (`ADMIN`).
   - Parâmetro `:id`: UUID válido da turma.
   - Retorno de Sucesso: `HTTP 200 OK`
     ```typescript
     {
       success: true,
       data: ActiveClassDTO
     }
     ```
   - Erros da API:
     - `404 NOT_FOUND` com `code: "CLASS_NOT_FOUND"`: Turma não encontrada.

3. **Excluir/Destruir Turma Ativa:** `DELETE /api/admin/turmas/:id`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Restrito a Administradores Gerais (`ADMIN`).
   - Parâmetro `:id`: UUID válido da turma.
   - Comportamento no Banco: Aciona a procedure `excluir_turma` com a trigger `handle_turma_delete` disparando `BEFORE DELETE`. Todos os membros matriculados na sala são desvinculados (`turma_id = NULL`, `data_entrada_turma = NULL`) e membros com papel `LIDER` são automaticamente rebaixados para `ALUNO` (preservando `ADMIN`).
   - Retorno de Sucesso: `HTTP 200 OK`
     ```typescript
     {
       success: true,
       data: {
         message: "Turma destruída com sucesso."
       }
     }
     ```
   - Erros da API:
     - `404 NOT_FOUND` com `code: "CLASS_NOT_FOUND"`: Turma inexistente.
     - `403 FORBIDDEN` com `code: "AUTH_FORBIDDEN"`: Usuário não é administrador geral.

4. **Modo God na Listagem de Membros:** `GET /api/turmas/membros?turmaId=<uuid>&page=<n>`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Para alunos e líderes, a listagem continua retornando os membros de sua própria turma vinculada. Para Administradores Gerais (`ADMIN`), a rota agora aceita o parâmetro opcional `turmaId` na query string, permitindo inspecionar qualquer turma sem precisar estar matriculado nela.
   - Retorno de Sucesso: `HTTP 200 OK` com `{ success: true, data: ClassMemberDTO[], meta: { pagination } }`.

---

### Ações Exigidas para o Frontend:

- [x] **Adoção dos Contratos e Schemas (@shared):**
  - [x] Importar `ActiveClassDTO`, `ApiResponse` de `@shared/types`:
    ```typescript
    import { ApiResponse, ActiveClassDTO } from '@shared/types';
    ```
  - [x] Importar `adminActiveClassesPaginationQuerySchema`, `classIdParamSchema` de `@shared/schemas/classSchema`:
    ```typescript
    import { adminActiveClassesPaginationQuerySchema, classIdParamSchema } from '@shared/schemas/classSchema';
    ```

- [x] **Integração do Hook `useActiveClasses.ts` (`frontend/src/features/system-admin/hooks/useActiveClasses.ts`):**
  - [x] Substituir o mock em memória por chamadas reais via TanStack Query:
    - [x] `useActiveClasses(page: number)`: Consumir `GET /api/admin/turmas?page=${page}&limit=5` retornando as turmas ativas e metadados de paginação.
    - [x] `useDeleteClass()`: Consumir `DELETE /api/admin/turmas/${id}`. Ao obter sucesso, invalidar as queries `['admin-active-classes']` para re-renderizar a listagem e disparar feedback amigável ao usuário.

- [x] **Conexão da Tela de Turmas Ativas (`ActiveClassesPage.tsx`):**
  - [x] Conectar a tabela/grid de turmas ativas ao hook `useActiveClasses`, exibindo nome oficial, código de convite, contagem de membros ativos (`activeMembers`), ano, curso, turno e sala.
  - [x] Integrar modal customizado de confirmação de exclusão (evitando `window.confirm` conforme `GEMINI.md`) com acionamento de `useDeleteClass()`.
  - [x] Incluir paginação padronizada em 5 itens por página utilizando os metadados de `meta.pagination`.

- [x] **Navegação e Modo God na Gestão da Turma:**
  - [x] Na ação de visualizar detalhes da turma a partir de `ActiveClassesPage.tsx`, navegar para a tela do painel da turma (`/app/painel-turma?turmaId=<id>`).
  - [x] Na tela do painel da turma (`ClassAdminPage.tsx` e seus blocos), ler `turmaId`, exibir banner de inspeção para Admin com retorno a `/app/admin-turmas` e passar `turmaId` para `useClassMembers`, `useClassEvents`, `useUsefulLinks` e `InviteSection`.

---

## 🟢 Concluído: Meta de Contribuição e Financiamento Coletivo (/api/financiamento)

**Data/Contexto:** Endpoints da API REST para transparência e gestão da meta global de contribuição/arrecadação mensal da plataforma (`/api/financiamento`).

### 1. Endpoints Disponíveis:
1. **Consultar Arrecadação Global:** `GET /api/financiamento`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Liberado para qualquer usuário autenticado (`ALUNO`, `LIDER`, `ADMIN`).
   - Retorno de Sucesso: `HTTP 200 OK`
     ```typescript
     {
       success: true,
       data: {
         metaArrecadadaMes: number, // Valor em reais (ex: 250.00)
         updatedAt: string | null   // ISO 8601 UTC da última alteração
       }
     }
     ```

2. **Atualizar Arrecadação Mensal:** `PUT /api/financiamento`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Acesso restrito exclusivo para Administrador Geral (`ADMIN`). Usuários sem perfil ADMIN recebem `403 AUTH_FORBIDDEN`.
   - Body (`UpdateFundingPayload`):
     ```json
     {
       "metaArrecadadaMes": 350.50
     }
     ```
   - Retorno de Sucesso: `HTTP 200 OK`
     ```typescript
     {
       success: true,
       data: {
         metaArrecadadaMes: number,
         updatedAt: string | null
       }
     }
     ```
   - Erros da API:
     - `400 BAD_REQUEST` com `code: "VALIDATION_ERROR"`: Se o valor for negativo (`< 0`) ou ultrapassar o teto permitido (`100000`).
     - `403 FORBIDDEN` com `code: "AUTH_FORBIDDEN"`: Usuário não possui perfil `ADMIN`.

---

### Ações Exigidas para o Frontend:

- [x] **Adoção dos Contratos e Schemas (@shared):**
  - [x] Importar `FundingDTO`, `UpdateFundingPayload` e `ApiResponse` de `@shared/types`:
    ```typescript
    import { ApiResponse, FundingDTO, UpdateFundingPayload } from '@shared/types';
    ```
  - [x] Importar `updateFundingSchema`, `UpdateFundingInput` de `@shared/schemas/fundingSchema`:
    ```typescript
    import { updateFundingSchema, type UpdateFundingInput } from '@shared/schemas/fundingSchema';
    ```

- [x] **Integração do Hook `useFunding.ts` (`frontend/src/features/system-admin/hooks/useFunding.ts`):**
  - [x] Substituir o mock em memória por chamadas reais via TanStack Query:
    - [x] `useFunding()`: Consumir `GET /api/financiamento` retornando `FundingDTO` (ou `data.data.metaArrecadadaMes`).
    - [x] `useUpdateFunding()`: Consumir `PUT /api/financiamento` enviando `{ metaArrecadadaMes: amount }`.
    - [x] Após sucesso da mutação, invalidar a query `['funding']` para sincronizar instantaneamente todos os componentes inscritos.

- [x] **Atualização dos Componentes de Visualização:**
  - [x] **`CrowdfundingBanner.tsx` (`frontend/src/features/dashboard/components/CrowdfundingBanner.tsx`):**
    - [x] Consumir o valor reativo retornado por `useFunding()`.
    - [x] Garantir formatação monetária correta e exibição da barra de progresso em relação à meta de R$ 50,00.
  - [x] **`FundingSection.tsx` (`frontend/src/features/system-admin/components/FundingSection.tsx`):**
    - [x] Conectar formulário ao `useUpdateFunding()` enviando o número informado no input.
    - [x] Exibir toast/feedback amigável com a resposta do backend e tratar eventuais erros da API.

---

## 🟢 Concluído: Links Úteis da Turma e Desvinculação Voluntária (Sair da Turma)

**Data/Contexto:** Endpoints da API REST para gerenciamento de links úteis da sala (`/api/turmas/links`) e desvinculação voluntária de membro autenticado (`POST /api/turmas/sair`).

### 1. Endpoints de Links Úteis Disponíveis:
1. **Listar Links Úteis:** `GET /api/turmas/links`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Query opcional (apenas Admin geral): `?turmaId=<uuid>`
   - Sucesso: `HTTP 200 OK`
     ```typescript
     {
       success: true,
       data: LinkDTO[] // Array de links ordenados por createdAt DESC
     }
     ```
   - Cada item (`LinkDTO`) possui:
     - `id: string` (UUID)
     - `turmaId: string` (UUID)
     - `titulo: string`
     - `urlLink: string`
     - `criadoPor: string | null` (UUID)
     - `createdAt: string` (ISO 8601 UTC)

2. **Criar Link Útil:** `POST /api/turmas/links`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Apenas `LIDER` ou `ADMIN` (alunos recebem `403 AUTH_FORBIDDEN`).
   - Body (`CreateLinkPayload`):
     ```json
     {
       "titulo": "Pasta do Drive da Sala",
       "urlLink": "https://drive.google.com/..."
     }
     ```
   - Sucesso: `HTTP 201 CREATED`
     ```typescript
     {
       success: true,
       data: LinkDTO
     }
     ```

3. **Excluir Link Útil:** `DELETE /api/turmas/links/:id`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Apenas `LIDER` da respectiva turma ou `ADMIN` (alunos recebem `403 AUTH_FORBIDDEN`).
   - Param: `:id` (UUID do link a ser excluído).
   - Sucesso: `HTTP 200 OK`
     ```typescript
     {
       success: true,
       data: {
         message: "Link útil excluído com sucesso."
       }
     }
     ```

### 2. Endpoint de Sair da Turma Disponível:
1. **Desvincular-se Voluntariamente da Turma:** `POST /api/turmas/sair`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Qualquer usuário autenticado pertencente a uma turma (`ALUNO`, `LIDER`, `ADMIN`).
   - Sem payload de entrada.
   - Sucesso: `HTTP 200 OK`
     ```typescript
     {
       success: true,
       data: {
         message: "Você saiu da turma com sucesso."
       }
     }
     ```
   - Tratamento de Erros da API:
     - `400 BAD_REQUEST` com `code: "LAST_LEADER_CANNOT_LEAVE"`: Regra Anti-Orfandade violada. O usuário é o único líder ativo e a turma possui outros alunos ("Você é o único líder da turma. Promova outro membro a líder antes de sair da turma.").
     - `400 BAD_REQUEST` com `code: "USER_ALREADY_WITHOUT_CLASS"`: Usuário não pertence a nenhuma turma.

---

### Ações Exigidas para o Frontend:

- [x] **Adoção dos Contratos e Schemas (@shared):**
  - [x] Importar `LinkDTO`, `CreateLinkPayload` e `ApiResponse` de `@shared/types`:
    ```typescript
    import { ApiResponse, LinkDTO, CreateLinkPayload } from '@shared/types';
    ```
  - [x] Importar `createLinkSchema`, `CreateLinkInput` de `@shared/schemas/linkSchema`:
    ```typescript
    import { createLinkSchema, type CreateLinkInput } from '@shared/schemas/linkSchema';
    ```

- [x] **Integração do Hook `useUsefulLinks.ts` (`frontend/src/features/class-admin/hooks/useUsefulLinks.ts`):**
  - [x] Substituir o array mockado `linksDB` por chamadas reais via TanStack Query:
    - [x] `useUsefulLinks()`: Consumir `GET /api/turmas/links` retornando `LinkDTO[]`.
    - [x] `useCreateLink()`: Consumir `POST /api/turmas/links` enviando `{ titulo, urlLink }`.
    - [x] `useDeleteLink()`: Consumir `DELETE /api/turmas/links/${id}`.
    - [x] Invalidar a query `['useful-links']` após criação e exclusão bem-sucedidas.

- [x] **Atualização dos Componentes de Visualização e Gestão:**
  - [x] **`UsefulLinksSection.tsx` (`frontend/src/features/class-admin/components/UsefulLinksSection.tsx`):**
    - [x] Atualizar o formulário do React Hook Form para utilizar `createLinkSchema` com os campos `titulo` e `urlLink`.
    - [x] Mapear a tabela para exibir `link.titulo` e `link.urlLink` (com link clicável `href={link.urlLink}`).
  - [x] **`ClassSidebar.tsx` (`frontend/src/features/calendar/components/ClassSidebar.tsx`):**
    - [x] Mapear `link.titulo` e `link.urlLink` no bloco de Links Rápidos.
    - [x] No bloco "Sair da Turma", conectar a função `handleLeaveClass` ao endpoint real `POST /api/turmas/sair` via mutation (`useMutation`).
    - [x] Tratar erro `400 LAST_LEADER_CANNOT_LEAVE` exibindo feedback visual integrado (banner) amigável para promover outro líder antes.
    - [x] No sucesso de `sair_da_turma`, invalidar a query `['me']` e redirecionar para `/app/dashboard`.
  - [x] **`FixedLinks.tsx` / `QuickAccess.tsx` (Dashboard):**
    - [x] Garantir consumo reativo dos links reais da turma com `link.titulo` e `link.urlLink`.

---

## 🟢 Concluído: Fase 1 do Calendário e Eventos da Turma (Exibição & Gestão de Eventos)

**Data/Contexto:** Endpoints da API REST para consulta por período, criação, edição e exclusão de eventos da turma (`/api/turmas/eventos`), além da inclusão dos dados cadastrais completos da turma (`ano`, `curso`, `turno`, `localSala`) no cabeçalho do perfil do usuário (`GET /api/me`).

### 1. Dados Reais da Turma no Cabeçalho (Auth / Sessão):
O objeto `turma` retornado em `GET /api/me` e `PUT /api/me/profile` (`TurmaSummaryDTO`) foi expandido e agora inclui:
- `id`: string (UUID da turma)
- `nomeOficial`: string (ex: "3º TDS Manhã")
- `codigoConvite`: string | null (código de 6 caracteres)
- `ano`: "1º" | "2º" | "3º" | null
- `curso`: string | null (ex: "Desenvolvimento de Sistemas")
- `turno`: "Manhã" | "Tarde" | "Noite" | "Integral" | null
- `localSala`: string | null (ex: "Laboratório 3")

### 2. Endpoints de Eventos Disponíveis:
1. **Listar Eventos da Turma:** `GET /api/turmas/eventos?startDate=${start}&endDate=${end}`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Query Params:
     - `startDate`: string (data inicial ISO 8601).
     - `endDate`: string (data final ISO 8601).
     - `turmaId`: string opcional (apenas para Admin Geral consultar turma específica).
   - **Regra de Validação:** Intervalo entre `startDate` e `endDate` não pode exceder **45 dias**.
   - Ordenação: Cronológica ascendente por `dataHoraLimite ASC`.
   - Sucesso: `HTTP 200 OK` -> `{ success: true, data: EventDTO[] }`
   - O campo `descricao` é retornado na íntegra sem truncamento no backend.

2. **Criar Evento de Turma:** `POST /api/turmas/eventos`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Permissão: Apenas `LIDER` da respectiva turma ou `ADMIN` geral.
   - Body:
     ```typescript
     {
       materia: string; // min 2, max 100 caracteres
       categoria: "Prova" | "Trabalho" | "Tarefa" | "Aviso";
       dataHoraLimite: string; // ISO 8601 UTC
       descricao?: string | null; // max 1000 caracteres
       anexoUrl?: string | null; // URL válida, max 500 caracteres
     }
     ```
   - Sucesso: `HTTP 201 Created` -> `{ success: true, data: EventDTO }`

3. **Atualizar Evento:** `PUT /api/turmas/eventos/:id`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Param: `:id` (UUID do evento).
   - Permissão: Apenas `LIDER` da respectiva turma ou `ADMIN` geral.
   - Body: campos parciais de `createEventSchema`.
   - Sucesso: `HTTP 200 OK` -> `{ success: true, data: EventDTO }`

4. **Excluir Evento:** `DELETE /api/turmas/eventos/:id`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Param: `:id` (UUID do evento).
   - Permissão: Apenas `LIDER` da respectiva turma ou `ADMIN` geral.
   - Sucesso: `HTTP 200 OK` -> `{ success: true, data: { message: "Evento removido com sucesso." } }`

### Códigos de Erro da API:
- `400 BAD_REQUEST` (`VALIDATION_ERROR`): Falha no schema Zod (ex: intervalo superior a 45 dias, categoria inválida, data mal formatada).
- `400 BAD_REQUEST` (`USER_WITHOUT_CLASS`): Usuário autenticado não está enturmado.
- `400 BAD_REQUEST` (`TURMA_REQUIRED`): Administrador não informou `turmaId` e não possui turma vinculada.
- `401 UNAUTHORIZED` (`AUTH_UNAUTHORIZED`): Token ausente ou inválido.
- `403 FORBIDDEN` (`AUTH_FORBIDDEN`): Acesso restrito a Líderes/Admin, ou tentativa de gerenciar eventos de outra turma.
- `404 NOT_FOUND` (`NOT_FOUND`): Evento não encontrado.

### Ações Exigidas para o Frontend:

- [x] **Integração dos Dados da Turma no Cabeçalho:**
  - [x] Consumir `user?.turma` expandido (`ano`, `curso`, `turno`, `localSala`) para exibir o resumo completo da sala no cabeçalho das páginas e no painel da turma.

- [x] **Adoção dos Novos Schemas e Tipos (@shared):**
  - [x] Importar `EventDTO`, `CreateEventPayload`, `UpdateEventPayload` de `@shared/types`.
  - [x] Importar `createEventSchema`, `updateEventSchema`, `listEventsQuerySchema` de `@shared/schemas/eventSchema`.

- [x] **Integração das Chamadas de API no Hook de Eventos:**
  - [x] Conectar `useClassEvents.ts` à rota `GET /api/turmas/eventos?startDate=${start}&endDate=${end}` via TanStack Query.
  - [x] Conectar as mutações de criação (`POST`), edição (`PUT /:id`) e exclusão (`DELETE /:id`).
  - [x] Invalidar a query `['class-events']` após o sucesso de qualquer mutação.

- [x] **Atualização do Modal de Eventos (`EventForm.tsx`):**
  - [x] Atualizar formulário para mapear os campos canônicos (`materia`, `categoria`, `dataHoraLimite`, `descricao`, `anexoUrl`).
  - [x] Remover campos/mocks obsoletos (`subject`, `dueDate`, etc.).

---


## 🟢 Concluído: Fase 2 da Gestão de Membros da Turma (Moderação & Poderes do Líder)
**Data/Contexto:** Endpoints da API REST para permitir que Líderes de Turma (e Administradores Gerais) gerenciem o quadro de alunos e liderança de sua sala, promovendo alunos a líder, rebaixando líderes para aluno e desvinculando/expulsando membros.

### Endpoints Disponíveis:
1. **Promover a Líder:** `PATCH /api/turmas/membros/:id/promover`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Param: `:id` (UUID do membro alvo).
   - Sucesso: `HTTP 200 OK` -> `{ success: true, data: { message: "Membro promovido a líder com sucesso." } }`
2. **Rebaixar para Aluno:** `PATCH /api/turmas/membros/:id/rebaixar`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Param: `:id` (UUID do líder alvo).
   - Sucesso: `HTTP 200 OK` -> `{ success: true, data: { message: "Líder rebaixado para aluno com sucesso." } }`
3. **Expulsar da Turma:** `DELETE /api/turmas/membros/:id`
   - Header: `Authorization: Bearer <session.access_token>`.
   - Param: `:id` (UUID do membro alvo).
   - Sucesso: `HTTP 200 OK` -> `{ success: true, data: { message: "Aluno removido da turma com sucesso." } }`

### Códigos de Erro da API:
- `403 FORBIDDEN` (`AUTH_FORBIDDEN`): Usuário autenticado não é Líder da turma nem Administrador Geral, ou está tentando moderar membro de outra turma.
- `409 CONFLICT` (`LAST_LEADER_CONFLICT`): Regra Anti-Orfandade violada. Tentativa de rebaixar ou expulsar o único líder restante da turma ("A turma não pode ficar sem nenhum líder. Promova outro membro antes.").
- `400 BAD_REQUEST` (`CANNOT_MODIFY_SELF`): Tentativa de rebaixar ou expulsar a si mesmo ("Você não pode realizar esta ação consigo mesmo pelo painel de moderação.").
- `400 BAD_REQUEST` (`VALIDATION_ERROR`): O `:id` informado não é um UUID válido.
- `404 NOT_FOUND` (`NOT_FOUND`): Membro não encontrado ou não pertence a esta turma.

### Ações Exigidas para o Frontend:

- [x] **Adoção dos Schemas e Tipos (@shared):**
  - [x] Utilizar o schema de validação `classMemberIdParamSchema` de `@shared/schemas/classSchema` se necessário para validar IDs antes do disparo.
  - [x] Consumir envelope padronizado `ApiResponse<{ message: string }>` de `@shared/types`.

- [x] **Atualização dos Mutations em `useClassMembers.ts`:**
  - [x] Atualizar ou implementar mutation de promoção (`usePromoteMember` ou similar) apontando para `PATCH /api/turmas/membros/${memberId}/promover`.
  - [x] Atualizar ou implementar mutation de rebaixamento (`useDemoteMember` ou similar) apontando para `PATCH /api/turmas/membros/${memberId}/rebaixar`.
  - [x] Atualizar ou implementar mutation de expulsão (`useExpelMember` ou similar) apontando para `DELETE /api/turmas/membros/${memberId}`.
  - [x] Após o sucesso de qualquer uma das mutações:
    - [x] Invalidar a query dos membros da turma (`queryClient.invalidateQueries({ queryKey: ['class-members'] })`).
    - [x] Exibir toast/feedback amigável de sucesso com a mensagem retornada pelo backend (`data.message`).

- [x] **Integração no Componente `MemberManagementSection.tsx`:**
  - [x] **Botão "Promover a Líder":**
    - Exibir apenas para membros com `role === 'ALUNO'` quando o usuário logado for `LIDER` ou `ADMIN`.
    - Disparar a mutação correspondente com modal/confirmação amigável estilizado com Tailwind/shadcn.
  - [x] **Botão "Rebaixar para Aluno":**
    - Exibir apenas para líderes (`role === 'LIDER'`), exceto para a linha do próprio usuário logado (`member.id === currentUser.id`).
    - Ao confirmar no modal, acionar a mutação de rebaixamento.
    - Se a API retornar `409 LAST_LEADER_CONFLICT`, capturar no `onError` e exibir toast explicativo: *"A turma não pode ficar sem nenhum líder. Promova outro membro antes."*
  - [x] **Botão "Remover da Turma" / "Expulsar":**
    - Desabilitar ou ocultar para a linha do próprio usuário logado (`member.id === currentUser.id`).
    - Ao confirmar no modal de remoção, acionar a mutação de expulsão.
    - Se a API retornar `409 LAST_LEADER_CONFLICT`, capturar no `onError` e exibir toast explicativo de proteção do último líder.
  - [x] **Garantia de Regra Visual (GEMINI.md):**
    - Nunca usar `window.confirm` ou `window.alert` nativos; usar os diálogos padronizados já existentes no componente com ícones Lucide React (sem emojis).

---

## 🟢 Concluído: Fase 1 da Gestão de Membros da Turma (Listagem de Colegas de Sala)

**Data/Contexto:** Endpoint `GET /api/turmas/membros` permitindo que alunos e líderes de uma turma listem os colegas de sala com paginação e ordenação direta no banco (Líderes primeiro, depois ordem alfabética).

### Ações Exigidas para o Frontend:

- [x] **Adoção dos Contratos e Schemas (@shared):**
  - [x] Importar `ClassMemberDTO` e `ApiResponse` de `@shared/types`:
    ```typescript
    import { ApiResponse, ClassMemberDTO } from '@shared/types';
    ```
  - [x] Importar `classMembersPaginationQuerySchema` de `@shared/schemas/classSchema`:
    ```typescript
    import { classMembersPaginationQuerySchema } from '@shared/schemas/classSchema';
    ```

- [x] **Integração da Chamada de API (`GET /api/turmas/membros`):**
  - [x] **Requisição de Listagem Paginada:**
    - Header: `Authorization: Bearer <session.access_token>`.
    - Query param: `page` (número inteiro, padrão: 1).
    - Exemplo de URL: `/api/turmas/membros?page=1`
    - Retorno de Sucesso: `HTTP 200 OK` com envelope:
      ```typescript
      {
        success: true,
        data: ClassMemberDTO[], // Array com até 5 itens ordenados (Líderes primeiro, depois nome ASC)
        meta: {
          pagination: {
            page: number,
            limit: 5,
            total: number,
            totalPages: number
          }
        }
      }
      ```
    - Cada item em `data` possui os campos:
      - `id: string`
      - `nome: string`
      - `email: string`
      - `role: 'ALUNO' | 'LIDER' | 'ADMIN'`
      - `dataEntradaTurma: string | null` (ISO 8601 UTC)
    - Tratamento de Erros da API:
      - `400 BAD_REQUEST` com `code: "BAD_REQUEST"`: Usuário não pertence a nenhuma turma.

- [x] **Atualização do Hook e Componente de Membros (`MemberManagementSection.tsx`):**
  - [x] Atualizar o hook `useClassMembers(page: number)` para realizar requisição real via TanStack Query (`useQuery`) chamando `GET /api/turmas/membros?page=${page}` em vez do array mockado em memória.
  - [x] Substituir a paginação e ordenação feitas no client-side (`slice` e `sort`) pelo controle direto dos metadados recebidos do backend (`meta.pagination.totalPages`).
  - [x] Mapear os campos no render da tabela:
    - Nome: `member.nome`
    - Email: `member.email`
    - Cargo: `member.role === 'LIDER'` (exibir badge de Líder) ou `member.role === 'ALUNO'` (exibir badge de Aluno)
    - Data de Entrada: `member.dataEntradaTurma ? new Date(member.dataEntradaTurma).toLocaleDateString('pt-BR') : '-'`

---

## 🟢 Concluído: Etapa 3 do Fluxo de Turmas (Entrada via Código de Convite)
**Data/Contexto:** Endpoint `POST /api/turmas/entrar` permitindo que alunos autenticados sem turma ingressem em uma sala existente através de código de convite de 6 caracteres alfanuméricos.

### Ações Exigidas para o Frontend:

- [x] **Adoção dos Contratos e Schemas (@shared):**
  - [x] Importar `joinClassSchema` e tipo `JoinClassInput` de `@shared/schemas/classSchema`:
    ```typescript
    import { joinClassSchema, type JoinClassInput } from '@shared/schemas/classSchema';
    ```
  - [x] Importar `JoinClassPayload`, `JoinClassResponse`, `ApiResponse` de `@shared/types`:
    ```typescript
    import { ApiResponse, JoinClassPayload, JoinClassResponse } from '@shared/types';
    ```

- [x] **Integração da Chamada de API (`POST /api/turmas/entrar`):**
  - [x] **Requisição de Ingresso na Turma:**
    - Header: `Authorization: Bearer <session.access_token>`.
    - Body:
      ```typescript
      {
        codigoConvite: string // 6 caracteres alfanuméricos
      }
      ```
    - Retorno de Sucesso: `HTTP 200 OK` com envelope:
      ```typescript
      {
        success: true,
        data: {
          turmaId: string,
          nomeOficial: string
        }
      }
      ```
    - Tratamento de Erros da API:
      - `400 BAD_REQUEST` com `code: "ALREADY_IN_CLASS"`: O usuário já está vinculado a uma turma.
      - `404 NOT_FOUND` com `code: "NOT_FOUND"`: Código de turma inválido ou inexistente.
      - `400 BAD_REQUEST` com `code: "VALIDATION_ERROR"`: Formato incorreto (diferente de 6 caracteres alfanuméricos).

- [x] **Integração no Componente `JoinClassModal.tsx`:**
  - [x] Conectar formulário ao mutation do TanStack Query (`useMutation`) chamando `POST /api/turmas/entrar`.
  - [x] Após sucesso:
    - Fechar o modal `JoinClassModal`.
    - Exibir feedback de boas-vindas com o nome da turma (`data.nomeOficial`).
    - Invalidar a query `['me']` (e `['my-pending-class-request']`) para atualização reativa instantânea da Dashboard do aluno.

---

## 🟢 Concluído: Exposição do Código de Convite da Turma no Perfil (`GET /api/me`)
**Data/Contexto:** O endpoint `GET /api/me` agora expõe a propriedade `codigoConvite` no objeto `turma` do usuário autenticado (`user.turma.codigoConvite`), permitindo que o painel de liderança e gestão da turma exiba o código de convite real em vez de um mock.

### Ações Exigidas para o Frontend:

- [x] **Adoção do Tipo Atualizado (@shared/types):**
  - [x] A interface `TurmaSummaryDTO` (em `UserProfileDTO`) agora inclui `codigoConvite?: string | null`.

- [x] **Atualização do Componente `InviteSection.tsx` (`frontend/src/features/class-admin/components/InviteSection.tsx`):**
  - [x] Obter os dados do usuário autenticado através do hook de autenticação/perfil (`useAuth` ou similar).
  - [x] Substituir o valor estático `const inviteCode = "X8K9J4";` por `const inviteCode = user?.turma?.codigoConvite || "------";`.
  - [x] Validar que o botão de cópia copia o código dinâmico da turma.

---

## 🟢 Concluído: Etapa 2 do Fluxo de Turmas (Moderação pelo Administrador Geral)
**Data/Contexto:** Endpoints da API REST para gerenciamento da fila de moderação de solicitações de turmas pelo Administrador Geral (`/api/admin/pedidos-turma`).

### Ações Exigidas para o Frontend:

- [x] **Adoção dos Contratos e Schemas (@shared):**
  - [x] Importar `AdminClassRequestDTO`, `ApproveClassRequestPayload`, `ApproveClassRequestResponse`, `ApiResponse` de `@shared/types`:
    ```typescript
    import {
      ApiResponse,
      AdminClassRequestDTO,
      ApproveClassRequestPayload,
      ApproveClassRequestResponse,
    } from '@shared/types';
    ```
  - [x] Importar schemas Zod de moderação de `@shared/schemas/classSchema`:
    ```typescript
    import {
      approveClassRequestSchema,
      type ApproveClassRequestInput,
    } from '@shared/schemas/classSchema';
    ```

- [x] **Integração das Chamadas de API (`/api/admin/pedidos-turma`):**
  - *Atenção:* Todas as rotas administrativas requerem usuário com `role = 'ADMIN'` e header `Authorization: Bearer <session.access_token>`. Se um usuário não-admin chamar estas rotas, o backend responderá com `HTTP 403 AUTH_FORBIDDEN`.
  - [x] **Listagem de Pedidos Pendentes (`GET /api/admin/pedidos-turma?page=1`):**
    - Query param: `page` (default: 1).
    - Retorno de sucesso: status 200 com envelope:
      ```typescript
      {
        success: true,
        data: AdminClassRequestDTO[],
        meta: {
          pagination: {
            page: number,
            limit: 5,
            total: number,
            totalPages: number
          }
        }
      }
      ```
    - Cada item traz `solicitante: { id: string, nome: string, email: string }`, além de `ano`, `turno`, `curso`, `localSala`, `justificativa`, `status` e `createdAt`.
    - Ordenação em FIFO (`created_at ASC`), priorizando os pedidos solicitados há mais tempo.
    - Conectar ao componente de listagem `PendingRequestsSection.tsx` com paginação de 5 itens por página.
  - [x] **Aprovação de Turma (`POST /api/admin/pedidos-turma/:id/aprovar`):**
    - Payload (opcional, pode ser `{}`):
      ```typescript
      {
        nomeOficial?: string;  // Opcional. Se omitido, o backend compõe "${ano} ${curso} - ${turno}"
        codigoConvite?: string; // Opcional (6 caracteres alfanuméricos). Se omitido, o backend gera automaticamente um código único legível
      }
      ```
    - Retorno de sucesso: status 200 com envelope:
      ```typescript
      {
        success: true,
        data: {
          turmaId: string,
          nomeOficial: string,
          codigoConvite: string
        }
      }
      ```
    - Tratamento de Erros da API:
      - `404 NOT_FOUND`: Pedido não encontrado ou já processado.
      - `409 CONFLICT` com `code: "INVITE_CODE_ALREADY_EXISTS"`: O código manual informado já está em uso por outra turma.
    - Pós-sucesso: Fechar modal `PendingRequestModal`, exibir feedback com o código de convite gerado e invalidar a query de pedidos pendentes (`['admin-pending-class-requests']`).
  - [x] **Rejeição de Pedido (`DELETE /api/admin/pedidos-turma/:id`):**
    - Retorno de sucesso: status 200 com envelope `{ success: true, data: { message: "Solicitação de turma rejeitada com sucesso." } }`.
    - Pós-sucesso: Fechar modal e invalidar a query de pedidos pendentes (`['admin-pending-class-requests']`).

---

## 🟢 Concluído: Etapa 1 do Fluxo de Turmas (Solicitação pelo Aluno)
**Data/Contexto:** Criação da API REST para envio e consulta de solicitações de turma (`pedidos_turma`), incluindo suporte ao cancelamento e controle de unicidade anti-spam.

### Ações Exigidas para o Frontend:

- [x] **Adoção dos Contratos e Schemas (@shared):**
  - [x] Importar `createClassRequestSchema` e tipo `CreateClassRequestInput` de `@shared/schemas/classSchema`:
    ```typescript
    import { createClassRequestSchema, type CreateClassRequestInput } from '@shared/schemas/classSchema';
    ```
  - [x] Importar `ClassRequestDTO`, `AnoTurma`, `TurnoTurma` e `ApiResponse` de `@shared/types`:
    ```typescript
    import { ApiResponse, ClassRequestDTO, AnoTurma, TurnoTurma } from '@shared/types';
    ```

- [x] **Integração das Chamadas de API (`/api/turmas/pedidos`):**
  - [x] **Enviar Solicitação de Turma (`POST /api/turmas/pedidos`):**
    - Header: `Authorization: Bearer <session.access_token>`.
    - Payload esperado:
      ```typescript
      {
        ano: '1º' | '2º' | '3º',
        turno: 'Manhã' | 'Tarde' | 'Noite' | 'Integral',
        curso: string,
        localSala?: string | null,
        justificativa?: string | null
      }
      ```
    - Retorno de Sucesso: status 201 com envelope `{ success: true, data: ClassRequestDTO }`.
    - Tratamento de Erros da API:
      - `400 BAD_REQUEST` com `code: "ALREADY_IN_CLASS"`: O usuário já está vinculado a uma turma.
      - `409 CONFLICT` com `code: "CLASS_REQUEST_DUPLICATE"`: O usuário já possui uma solicitação pendente em andamento.
    - Após sucesso: fechar o modal `CreateClassModal` e invalidar a query de pedido pendente (`['my-pending-class-request']`).
  - [x] **Consultar Solicitação Pendente do Aluno (`GET /api/turmas/pedidos/meu`):**
    - Header: `Authorization: Bearer <session.access_token>`.
    - Retorno:
      - Se houver pedido pendente: status 200 `{ success: true, data: ClassRequestDTO }`.
      - Se não houver pedido ativo: status 200 `{ success: true, data: null }`.
    - Utilizar para exibir banner/aviso no Dashboard informando que o pedido da turma está em análise pela moderação.
  - [x] **Cancelar Solicitação Pendente (`DELETE /api/turmas/pedidos/meu`):**
    - Header: `Authorization: Bearer <session.access_token>`.
    - Retorno: status 200 `{ success: true, data: { message: "Solicitação de turma cancelada com sucesso." } }`.
    - Permite ao aluno desistir de uma solicitação incorreta para criar uma nova.
    - Após sucesso: invalidar a query `['my-pending-class-request']`.

- [x] **Ajuste do Modal `CreateClassModal.tsx`:**
  - [x] Integrar formulário com `react-hook-form` e `zodResolver(createClassRequestSchema)`.
  - [x] As opções do select de `ano` devem enviar `'1º'`, `'2º'`, `'3º'`.
  - [x] As opções do select de `turno` devem incluir `'Manhã'`, `'Tarde'`, `'Noite'`, `'Integral'`.

---

## 🟢 Concluído: CRUD Completo do Mural Geral de Avisos (`/api/avisos`)
**Data/Contexto:** Implementação das rotas REST no Node.js/Hono para o Mural Geral de Avisos (`avisos_gerais`), com paginação de 5 itens no banco, validações Zod e restrições por role (ADMIN).

### Ações Exigidas para o Frontend:

- [x] **Integração da API de Avisos (`frontend/src/features/mural/api/noticeApi.ts` ou hooks):**
  - [x] Criar/atualizar as chamadas de API apontando para `http://localhost:3000/api/avisos` com o header `Authorization: Bearer <session.access_token>`.
  - [x] **Tipagens e Contratos Oficiais:**
    - Importar `NoticeDTO`, `AvisoRemetente`, `AvisoBadge`, `ApiResponse` de `@shared/types`.
    - Importar schemas Zod de `@shared/schemas/noticeSchema`.

- [x] **Substituir Mock pelo Backend Real em `useNotices.ts`:**
  - [x] **Listagem Paginada (`GET /api/avisos?page=1`):** 5 itens por página ordenados por `dataPostagem DESC`.
  - [x] **Busca de Aviso por ID (`GET /api/avisos/:id`).**
  - [x] **Criação de Aviso (`POST /api/avisos`):** Apenas ADMIN.
  - [x] **Edição de Aviso (`PUT /api/avisos/:id`):** Apenas ADMIN.
  - [x] **Exclusão de Aviso (`DELETE /api/avisos/:id`):** Apenas ADMIN.

---

## 📦 Histórico: Auth & Contratos SSOT de Usuário

- [x] **Supabase Client no Frontend:**
  - [x] **Instalar Dependência:** Rodar `npm install @supabase/supabase-js` na pasta `/frontend`.
  - [x] Implementar a chamada `signInWithOAuth` do Google e capturar a Sessão (JWT) do Supabase.

- [x] **Adoção dos Contratos Compartilhados de Usuário (@shared/types):**
  - [x] Importar `UserProfileDTO` e `ApiResponse` de `@shared/types`.
  - [x] Substituir a interface manual `UserSessionData` por `UserProfileDTO`.
  - [x] Ajustar a leitura do objeto de turma para `user.turma.nomeOficial`.

- [x] **Guardião de Rotas & Onboarding (Desacoplado de Strings):**
  - [x] Criar `AuthProvider.tsx` para prover a sessão do Supabase.
  - [x] Envolver rotas `/app` com `ProtectedRoute`.
  - [x] Executar _fetch_ em `GET /api/me` com header `Authorization: Bearer <token>`.
  - [x] Redirecionamento baseado na flag `user.onboardingConcluido`.
