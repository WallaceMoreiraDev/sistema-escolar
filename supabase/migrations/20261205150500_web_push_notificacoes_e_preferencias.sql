-- =============================================================================
-- Migration: Etapa 1 (Fase 2) - Notificações Web Push, Preferências Granulares,
--            Idempotência de Lembretes e RPCs de Seleção Interna (service_role)
--
-- Segurança Máxima & Idempotência:
-- 1. public.push_subscriptions:
--    - Armazena endpoints HTTPS (anti-SSRF) e chaves criptográficas (p256dh/auth).
--    - RLS estrito: acesso exclusivo ao próprio dono (nem líderes nem admins leem).
--    - RPC atômica upsert_push_subscription() com trava pessimista no usuário,
--      reassociação segura de endpoint em PCs compartilhados e teto de 5 dispositivos.
-- 2. public.notificacao_preferencias:
--    - Preferências granulares por usuário (oportunidades com opt-in false).
--    - RLS estrito: SELECT/INSERT/UPDATE apenas para o próprio usuário.
-- 3. public.notificacao_lembretes_enviados:
--    - Garantia de idempotência para o cron de lembretes (UNIQUE evento_id + tipo).
--    - Revogado totalmente de PUBLIC, anon e authenticated; acesso exclusivo service_role.
-- 4. RPCs internas de seleção (service_role only):
--    - buscar_subscriptions_evento(): segmentação por turma, subgrupo, preferências
--      e exclusão automática de quem já concluiu a tarefa em usuario_tarefas_concluidas.
--    - buscar_subscriptions_aviso_geral(): filtro por onboarding e avisos_gerais = true.
-- =============================================================================


-- =============================================================================
-- HELPER INTERNO: ATUALIZAÇÃO AUTOMÁTICA DE updated_at
-- =============================================================================

CREATE OR REPLACE FUNCTION public.trg_touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;


-- =============================================================================
-- BLOCO 1: TABELA public.push_subscriptions E RPC upsert_push_subscription
-- =============================================================================

-- 1.1 Tabela de dispositivos Web Push
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE DEFAULT auth.uid(),
    endpoint TEXT NOT NULL UNIQUE CHECK (endpoint ~ '^https://' AND length(endpoint) <= 2048),
    p256dh TEXT NOT NULL CHECK (length(p256dh) BETWEEN 20 AND 512),
    auth TEXT NOT NULL CHECK (length(auth) BETWEEN 10 AND 256),
    plataforma VARCHAR(30) NOT NULL DEFAULT 'web' CHECK (plataforma IN ('android', 'ios', 'desktop', 'web')),
    is_pwa_standalone BOOLEAN NOT NULL DEFAULT false,
    user_agent VARCHAR(255) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ NULL
);

-- 1.2 Índices de performance
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id
ON public.push_subscriptions (user_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_updated
ON public.push_subscriptions (user_id, updated_at DESC);

-- Trigger para manter updated_at sempre atualizado
DROP TRIGGER IF EXISTS trg_push_subscriptions_updated_at ON public.push_subscriptions;
CREATE TRIGGER trg_push_subscriptions_updated_at
    BEFORE UPDATE ON public.push_subscriptions
    FOR EACH ROW EXECUTE PROCEDURE public.trg_touch_updated_at();

-- 1.3 RLS Estrito (Zero Vazamento de Chaves de Push)
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.push_subscriptions FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;

DROP POLICY IF EXISTS "push_subscriptions_select_own" ON public.push_subscriptions;
DROP POLICY IF EXISTS "push_subscriptions_insert_own" ON public.push_subscriptions;
DROP POLICY IF EXISTS "push_subscriptions_update_own" ON public.push_subscriptions;
DROP POLICY IF EXISTS "push_subscriptions_delete_own" ON public.push_subscriptions;

CREATE POLICY "push_subscriptions_select_own"
ON public.push_subscriptions
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY "push_subscriptions_insert_own"
ON public.push_subscriptions
FOR INSERT
TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "push_subscriptions_update_own"
ON public.push_subscriptions
FOR UPDATE
TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "push_subscriptions_delete_own"
ON public.push_subscriptions
FOR DELETE
TO authenticated
USING (user_id = (SELECT auth.uid()));

-- 1.4 RPC Atômica e Segura: public.upsert_push_subscription(...)
CREATE OR REPLACE FUNCTION public.upsert_push_subscription(
    p_endpoint TEXT,
    p_p256dh TEXT,
    p_auth TEXT,
    p_plataforma VARCHAR DEFAULT 'web',
    p_is_pwa_standalone BOOLEAN DEFAULT false,
    p_user_agent VARCHAR DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_endpoint TEXT;
    v_p256dh TEXT;
    v_auth TEXT;
    v_plataforma VARCHAR(30);
    v_user_agent VARCHAR(255);
    v_subscription_id UUID;
BEGIN
    -- 1. Autenticação obrigatória
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'AUTH_UNAUTHORIZED: Usuário não autenticado.'
            USING ERRCODE = '42501';
    END IF;

    -- 2. Sanitização e validação anti-SSRF / tamanho de payload
    v_endpoint := TRIM(COALESCE(p_endpoint, ''));
    v_p256dh := TRIM(COALESCE(p_p256dh, ''));
    v_auth := TRIM(COALESCE(p_auth, ''));
    v_plataforma := LOWER(TRIM(COALESCE(p_plataforma, 'web')));
    v_user_agent := NULLIF(LEFT(TRIM(COALESCE(p_user_agent, '')), 255), '');

    IF v_endpoint !~ '^https://' OR v_endpoint ~ '\s' OR length(v_endpoint) > 2048 THEN
        RAISE EXCEPTION 'INVALID_PUSH_ENDPOINT: Endpoint de push deve usar HTTPS válido com até 2048 caracteres.'
            USING ERRCODE = '22023';
    END IF;

    IF length(v_p256dh) < 20 OR length(v_p256dh) > 512 THEN
        RAISE EXCEPTION 'INVALID_PUSH_P256DH: Chave p256dh com comprimento inválido.'
            USING ERRCODE = '22023';
    END IF;

    IF length(v_auth) < 10 OR length(v_auth) > 256 THEN
        RAISE EXCEPTION 'INVALID_PUSH_AUTH: Chave auth com comprimento inválido.'
            USING ERRCODE = '22023';
    END IF;

    IF v_plataforma NOT IN ('android', 'ios', 'desktop', 'web') THEN
        RAISE EXCEPTION 'INVALID_PUSH_PLATFORM: Plataforma inválida.'
            USING ERRCODE = '22023';
    END IF;

    -- Trava pessimista na linha do usuário para serializar o limite de 5 dispositivos
    PERFORM 1 FROM public.usuarios WHERE id = v_user_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'USER_NOT_FOUND: Usuário não encontrado.'
            USING ERRCODE = 'P0002';
    END IF;

    -- 3. Upsert atômico com reassociação segura de endpoint (computadores compartilhados)
    INSERT INTO public.push_subscriptions (
        user_id,
        endpoint,
        p256dh,
        auth,
        plataforma,
        is_pwa_standalone,
        user_agent,
        updated_at
    )
    VALUES (
        v_user_id,
        v_endpoint,
        v_p256dh,
        v_auth,
        v_plataforma,
        COALESCE(p_is_pwa_standalone, false),
        v_user_agent,
        NOW()
    )
    ON CONFLICT (endpoint) DO UPDATE SET
        user_id = v_user_id,
        p256dh = EXCLUDED.p256dh,
        auth = EXCLUDED.auth,
        plataforma = EXCLUDED.plataforma,
        is_pwa_standalone = EXCLUDED.is_pwa_standalone,
        user_agent = LEFT(EXCLUDED.user_agent, 255),
        updated_at = NOW()
    RETURNING id INTO v_subscription_id;

    -- 4. Limite anti-abuso: manter no máximo 5 subscriptions por user_id
    DELETE FROM public.push_subscriptions
    WHERE id IN (
        SELECT ps.id
        FROM public.push_subscriptions ps
        WHERE ps.user_id = v_user_id
        ORDER BY (ps.id = v_subscription_id) DESC, ps.updated_at DESC, ps.created_at DESC
        OFFSET 5
    );

    RETURN v_subscription_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.upsert_push_subscription(TEXT, TEXT, TEXT, VARCHAR, BOOLEAN, VARCHAR) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_push_subscription(TEXT, TEXT, TEXT, VARCHAR, BOOLEAN, VARCHAR) TO authenticated;


-- =============================================================================
-- BLOCO 2: TABELA public.notificacao_preferencias (PREFERÊNCIAS GRANULARES)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.notificacao_preferencias (
    user_id UUID PRIMARY KEY REFERENCES public.usuarios(id) ON DELETE CASCADE DEFAULT auth.uid(),
    novas_atividades BOOLEAN NOT NULL DEFAULT true,
    avisos_gerais BOOLEAN NOT NULL DEFAULT true,
    lembretes_vespera BOOLEAN NOT NULL DEFAULT true,
    votacoes BOOLEAN NOT NULL DEFAULT true,
    oportunidades BOOLEAN NOT NULL DEFAULT false,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_notificacao_preferencias_updated_at ON public.notificacao_preferencias;
CREATE TRIGGER trg_notificacao_preferencias_updated_at
    BEFORE UPDATE ON public.notificacao_preferencias
    FOR EACH ROW EXECUTE PROCEDURE public.trg_touch_updated_at();

-- RLS Estrito
ALTER TABLE public.notificacao_preferencias ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.notificacao_preferencias FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON public.notificacao_preferencias TO authenticated;
GRANT ALL ON public.notificacao_preferencias TO service_role;

DROP POLICY IF EXISTS "notificacao_preferencias_select_own" ON public.notificacao_preferencias;
DROP POLICY IF EXISTS "notificacao_preferencias_insert_own" ON public.notificacao_preferencias;
DROP POLICY IF EXISTS "notificacao_preferencias_update_own" ON public.notificacao_preferencias;

CREATE POLICY "notificacao_preferencias_select_own"
ON public.notificacao_preferencias
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY "notificacao_preferencias_insert_own"
ON public.notificacao_preferencias
FOR INSERT
TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "notificacao_preferencias_update_own"
ON public.notificacao_preferencias
FOR UPDATE
TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));


-- =============================================================================
-- BLOCO 3: TABELA public.notificacao_lembretes_enviados (IDEMPOTÊNCIA DO CRON)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.notificacao_lembretes_enviados (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    evento_id UUID NOT NULL REFERENCES public.eventos(id) ON DELETE CASCADE,
    tipo_lembrete VARCHAR(40) NOT NULL CHECK (tipo_lembrete IN ('VESPERA_24H')),
    enviado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    total_destinatarios INTEGER NOT NULL DEFAULT 0 CHECK (total_destinatarios >= 0),
    CONSTRAINT uq_notificacao_lembrete_evento_tipo UNIQUE (evento_id, tipo_lembrete)
);

-- RLS Estrito (nenhuma escrita para authenticated; acesso exclusivo service_role)
ALTER TABLE public.notificacao_lembretes_enviados ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.notificacao_lembretes_enviados FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.notificacao_lembretes_enviados TO service_role;

DROP POLICY IF EXISTS "notificacao_lembretes_enviados_select_admin" ON public.notificacao_lembretes_enviados;
CREATE POLICY "notificacao_lembretes_enviados_select_admin"
ON public.notificacao_lembretes_enviados
FOR SELECT
TO authenticated
USING (public.is_admin());


-- =============================================================================
-- BLOCO 4: RPCs DE SELEÇÃO DE DESTINATÁRIOS (EXCLUSIVAS service_role)
-- =============================================================================

-- 4.1 Seleção segmentada para eventos (novas atividades e lembretes de véspera)
CREATE OR REPLACE FUNCTION public.buscar_subscriptions_evento(
    p_turma_id UUID,
    p_grupo_destinatario TEXT,
    p_tipo TEXT,
    p_evento_id UUID DEFAULT NULL,
    p_autor_id UUID DEFAULT NULL
)
RETURNS TABLE (
    subscription_id UUID,
    user_id UUID,
    endpoint TEXT,
    p256dh TEXT,
    auth TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
BEGIN
    -- Trava obrigatória: apenas chamadas internas via service_role
    IF COALESCE(auth.role(), '') <> 'service_role' THEN
        RAISE EXCEPTION 'FORBIDDEN: Apenas serviços internos (service_role) podem consultar subscriptions.'
            USING ERRCODE = '42501';
    END IF;

    IF p_tipo NOT IN ('NOVA_ATIVIDADE', 'LEMBRETE_VESPERA') THEN
        RAISE EXCEPTION 'INVALID_NOTIFICATION_TYPE: Tipo de notificação inválido.'
            USING ERRCODE = '22023';
    END IF;

    RETURN QUERY
    SELECT
        ps.id AS subscription_id,
        ps.user_id,
        ps.endpoint,
        ps.p256dh,
        ps.auth
    FROM public.push_subscriptions ps
    INNER JOIN public.usuarios u
        ON u.id = ps.user_id
    LEFT JOIN public.notificacao_preferencias np
        ON np.user_id = ps.user_id
    WHERE u.turma_id = p_turma_id
      AND u.onboarding_concluido = true
      AND (
          (p_grupo_destinatario = 'TURMA_A' AND u.subgrupo_turma IN ('TURMA_A', 'GERAL'))
          OR (p_grupo_destinatario = 'TURMA_B' AND u.subgrupo_turma IN ('TURMA_B', 'GERAL'))
          OR (COALESCE(p_grupo_destinatario, 'TODOS') NOT IN ('TURMA_A', 'TURMA_B'))
      )
      AND (
          (
              p_tipo = 'NOVA_ATIVIDADE'
              AND (p_autor_id IS NULL OR ps.user_id <> p_autor_id)
              AND COALESCE(np.novas_atividades, true) = true
          )
          OR (
              p_tipo = 'LEMBRETE_VESPERA'
              AND COALESCE(np.lembretes_vespera, true) = true
              AND (
                  p_evento_id IS NULL
                  OR NOT EXISTS (
                      SELECT 1
                      FROM public.usuario_tarefas_concluidas utc
                      WHERE utc.evento_id = p_evento_id
                        AND utc.user_id = ps.user_id
                  )
              )
          )
      );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.buscar_subscriptions_evento(UUID, TEXT, TEXT, UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.buscar_subscriptions_evento(UUID, TEXT, TEXT, UUID, UUID) TO service_role;

-- 4.2 Seleção para avisos gerais do Mural Institucional
CREATE OR REPLACE FUNCTION public.buscar_subscriptions_aviso_geral(
    p_autor_id UUID DEFAULT NULL
)
RETURNS TABLE (
    subscription_id UUID,
    user_id UUID,
    endpoint TEXT,
    p256dh TEXT,
    auth TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
BEGIN
    -- Trava obrigatória: apenas chamadas internas via service_role
    IF COALESCE(auth.role(), '') <> 'service_role' THEN
        RAISE EXCEPTION 'FORBIDDEN: Apenas serviços internos (service_role) podem consultar subscriptions.'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT
        ps.id AS subscription_id,
        ps.user_id,
        ps.endpoint,
        ps.p256dh,
        ps.auth
    FROM public.push_subscriptions ps
    INNER JOIN public.usuarios u
        ON u.id = ps.user_id
    LEFT JOIN public.notificacao_preferencias np
        ON np.user_id = ps.user_id
    WHERE u.onboarding_concluido = true
      AND COALESCE(np.avisos_gerais, true) = true
      AND (p_autor_id IS NULL OR ps.user_id <> p_autor_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.buscar_subscriptions_aviso_geral(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.buscar_subscriptions_aviso_geral(UUID) TO service_role;
