-- =============================================================================
-- Migration: Etapa 1 (Fase 3A) - Estatísticas Detalhadas do Admin Geral e
--            CMS Dinâmico de Comunicados da Plataforma (Banners e Modais)
--
-- Segurança Máxima, RLS Estrito & Idempotência:
-- 1. RPC public.obter_estatisticas_admin(p_turma_id UUID DEFAULT NULL):
--    - SECURITY DEFINER SET search_path = public STABLE.
--    - Restrita exclusivamente a administradores gerais (public.is_admin()).
--    - Retorna apenas agregados numéricos e estatísticas por turma (zero PII,
--      zero e-mails, zero endpoints/chaves de push).
-- 2. Tabela public.comunicados_plataforma:
--    - CMS dinâmico de banners e modais com segmentação de público, expiração
--      opcional, proteção anti-XSS em cta_url e integridade de turma específica.
--    - RLS estrito: SELECT para admin ou usuário autenticado elegível (ativo e
--      não expirado); INSERT/UPDATE/DELETE exclusivos de public.is_admin().
-- 3. Tabela public.comunicados_plataforma_dispensas:
--    - Persistência cross-device de comunicados dispensados por usuário.
--    - RLS estrito: SELECT/INSERT/DELETE apenas para o próprio user_id,
--      validando em INSERT que o comunicado existe e é dispensável.
-- =============================================================================


-- =============================================================================
-- BLOCO 1: RPC SEGURA DE ESTATÍSTICAS DO ADMIN GERAL
-- =============================================================================

CREATE OR REPLACE FUNCTION public.obter_estatisticas_admin(
    p_turma_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
DECLARE
    v_resumo JSONB;
    v_por_turma JSONB;
BEGIN
    -- Trava obrigatória de segurança: apenas Administradores Gerais
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'FORBIDDEN: Apenas administradores gerais podem consultar estatísticas da plataforma.'
            USING ERRCODE = '42501';
    END IF;

    -- Agrega métricas globais ou filtradas por p_turma_id sem produto cartesiano
    WITH usuarios_escopo AS (
        SELECT
            u.id,
            u.onboarding_concluido,
            u.turma_id,
            u.subgrupo_turma
        FROM public.usuarios u
        WHERE p_turma_id IS NULL OR u.turma_id = p_turma_id
    ),
    resumo_usuarios AS (
        SELECT
            COUNT(*)::INT AS total_usuarios,
            COUNT(*) FILTER (WHERE ue.onboarding_concluido = true)::INT AS com_onboarding,
            COUNT(*) FILTER (WHERE ue.turma_id IS NOT NULL)::INT AS vinculados_turma,
            COUNT(*) FILTER (WHERE ue.subgrupo_turma = 'GERAL')::INT AS subgrupo_geral,
            COUNT(*) FILTER (WHERE ue.subgrupo_turma = 'TURMA_A')::INT AS subgrupo_turma_a,
            COUNT(*) FILTER (WHERE ue.subgrupo_turma = 'TURMA_B')::INT AS subgrupo_turma_b
        FROM usuarios_escopo ue
    ),
    resumo_turmas AS (
        SELECT COUNT(*)::INT AS total_turmas
        FROM public.turmas t
        WHERE p_turma_id IS NULL OR t.id = p_turma_id
    ),
    resumo_sessoes AS (
        SELECT
            COUNT(DISTINCT s.user_id) FILTER (WHERE s.updated_at >= NOW() - INTERVAL '24 hours')::INT AS ativos_24h,
            COUNT(DISTINCT s.user_id) FILTER (WHERE s.updated_at >= NOW() - INTERVAL '72 hours')::INT AS ativos_72h,
            COUNT(DISTINCT s.user_id)::INT AS ativos_7d
        FROM auth.sessions s
        INNER JOIN usuarios_escopo ue ON ue.id = s.user_id
        WHERE s.updated_at >= NOW() - INTERVAL '7 days'
    ),
    resumo_checklist AS (
        SELECT
            COUNT(*)::INT AS total_checks,
            COUNT(DISTINCT utc.user_id)::INT AS usuarios_usando_checklist
        FROM public.usuario_tarefas_concluidas utc
        INNER JOIN usuarios_escopo ue ON ue.id = utc.user_id
    ),
    resumo_push AS (
        SELECT
            COUNT(DISTINCT ps.user_id)::INT AS usuarios_com_push,
            COUNT(ps.id)::INT AS dispositivos_push,
            COUNT(DISTINCT ps.user_id) FILTER (WHERE ps.is_pwa_standalone = true)::INT AS usuarios_pwa_instalado,
            COUNT(DISTINCT ps.user_id) FILTER (WHERE ps.plataforma = 'android')::INT AS plat_android,
            COUNT(DISTINCT ps.user_id) FILTER (WHERE ps.plataforma = 'ios')::INT AS plat_ios,
            COUNT(DISTINCT ps.user_id) FILTER (WHERE ps.plataforma = 'desktop')::INT AS plat_desktop,
            COUNT(DISTINCT ps.user_id) FILTER (WHERE ps.plataforma = 'web')::INT AS plat_web
        FROM public.push_subscriptions ps
        INNER JOIN usuarios_escopo ue ON ue.id = ps.user_id
    )
    SELECT jsonb_build_object(
        'totalUsuarios', ru.total_usuarios,
        'comOnboarding', ru.com_onboarding,
        'vinculadosTurma', ru.vinculados_turma,
        'totalTurmas', rt.total_turmas,
        'ativos24h', rs.ativos_24h,
        'ativos72h', rs.ativos_72h,
        'ativos7d', rs.ativos_7d,
        'totalChecks', rc.total_checks,
        'usuariosUsandoChecklist', rc.usuarios_usando_checklist,
        'usuariosComPush', rp.usuarios_com_push,
        'dispositivosPush', rp.dispositivos_push,
        'usuariosPwaInstalado', rp.usuarios_pwa_instalado,
        'porPlataforma', jsonb_build_object(
            'android', rp.plat_android,
            'ios', rp.plat_ios,
            'desktop', rp.plat_desktop,
            'web', rp.plat_web
        ),
        'subgrupos', jsonb_build_object(
            'geral', ru.subgrupo_geral,
            'turmaA', ru.subgrupo_turma_a,
            'turmaB', ru.subgrupo_turma_b
        )
    )
    INTO v_resumo
    FROM resumo_usuarios ru
    CROSS JOIN resumo_turmas rt
    CROSS JOIN resumo_sessoes rs
    CROSS JOIN resumo_checklist rc
    CROSS JOIN resumo_push rp;

    -- Agrega métricas detalhadas por turma ordenadas por total de alunos DESC
    WITH alunos_por_turma AS (
        SELECT
            u.turma_id,
            COUNT(*)::INT AS total_alunos
        FROM public.usuarios u
        WHERE u.turma_id IS NOT NULL
          AND (p_turma_id IS NULL OR u.turma_id = p_turma_id)
        GROUP BY u.turma_id
    ),
    ativos_7d_por_turma AS (
        SELECT
            u.turma_id,
            COUNT(DISTINCT s.user_id)::INT AS ativos_7d
        FROM auth.sessions s
        INNER JOIN public.usuarios u ON u.id = s.user_id
        WHERE u.turma_id IS NOT NULL
          AND (p_turma_id IS NULL OR u.turma_id = p_turma_id)
          AND s.updated_at >= NOW() - INTERVAL '7 days'
        GROUP BY u.turma_id
    ),
    checklist_por_turma AS (
        SELECT
            u.turma_id,
            COUNT(DISTINCT utc.user_id)::INT AS usuarios_usando_checklist
        FROM public.usuario_tarefas_concluidas utc
        INNER JOIN public.usuarios u ON u.id = utc.user_id
        WHERE u.turma_id IS NOT NULL
          AND (p_turma_id IS NULL OR u.turma_id = p_turma_id)
        GROUP BY u.turma_id
    ),
    push_por_turma AS (
        SELECT
            u.turma_id,
            COUNT(DISTINCT ps.user_id)::INT AS usuarios_com_push,
            COUNT(DISTINCT ps.user_id) FILTER (WHERE ps.is_pwa_standalone = true)::INT AS usuarios_pwa_instalado
        FROM public.push_subscriptions ps
        INNER JOIN public.usuarios u ON u.id = ps.user_id
        WHERE u.turma_id IS NOT NULL
          AND (p_turma_id IS NULL OR u.turma_id = p_turma_id)
        GROUP BY u.turma_id
    ),
    eventos_7d_por_turma AS (
        SELECT
            e.turma_id,
            COUNT(*)::INT AS eventos_criados_7d
        FROM public.eventos e
        WHERE (p_turma_id IS NULL OR e.turma_id = p_turma_id)
          AND e.created_at >= NOW() - INTERVAL '7 days'
        GROUP BY e.turma_id
    ),
    turmas_agregadas AS (
        SELECT
            t.id AS turma_id,
            t.nome_oficial,
            t.curso,
            t.ano::TEXT AS ano,
            t.turno::TEXT AS turno,
            COALESCE(a.total_alunos, 0) AS total_alunos,
            COALESCE(act.ativos_7d, 0) AS ativos_7d,
            COALESCE(c.usuarios_usando_checklist, 0) AS usuarios_usando_checklist,
            COALESCE(p.usuarios_com_push, 0) AS usuarios_com_push,
            COALESCE(p.usuarios_pwa_instalado, 0) AS usuarios_pwa_instalado,
            COALESCE(ev.eventos_criados_7d, 0) AS eventos_criados_7d
        FROM public.turmas t
        LEFT JOIN alunos_por_turma a ON a.turma_id = t.id
        LEFT JOIN ativos_7d_por_turma act ON act.turma_id = t.id
        LEFT JOIN checklist_por_turma c ON c.turma_id = t.id
        LEFT JOIN push_por_turma p ON p.turma_id = t.id
        LEFT JOIN eventos_7d_por_turma ev ON ev.turma_id = t.id
        WHERE p_turma_id IS NULL OR t.id = p_turma_id
    )
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'turmaId', ta.turma_id,
                'nomeOficial', ta.nome_oficial,
                'curso', ta.curso,
                'ano', ta.ano,
                'turno', ta.turno,
                'totalAlunos', ta.total_alunos,
                'ativos7d', ta.ativos_7d,
                'usuariosUsandoChecklist', ta.usuarios_usando_checklist,
                'usuariosComPush', ta.usuarios_com_push,
                'usuariosPwaInstalado', ta.usuarios_pwa_instalado,
                'eventosCriados7d', ta.eventos_criados_7d
            )
            ORDER BY ta.total_alunos DESC, ta.nome_oficial ASC
        ),
        '[]'::jsonb
    )
    INTO v_por_turma
    FROM turmas_agregadas ta;

    RETURN jsonb_build_object(
        'resumo', v_resumo,
        'porTurma', COALESCE(v_por_turma, '[]'::jsonb)
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.obter_estatisticas_admin(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.obter_estatisticas_admin(UUID) TO authenticated;


-- =============================================================================
-- BLOCO 2: TABELA public.comunicados_plataforma (CMS DINÂMICO)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.comunicados_plataforma (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('BANNER', 'MODAL')),
    estilo VARCHAR(20) NOT NULL DEFAULT 'info' CHECK (estilo IN ('info', 'destaque', 'alerta')),
    titulo VARCHAR(120) NOT NULL CHECK (length(trim(titulo)) >= 3),
    mensagem TEXT NOT NULL CHECK (length(trim(mensagem)) BETWEEN 5 AND 1500),
    cta_label VARCHAR(40) NULL,
    cta_url TEXT NULL CHECK (cta_url IS NULL OR (cta_url ~ '^(https://|/app/)' AND cta_url !~ '\s' AND length(cta_url) <= 500)),
    publico_alvo VARCHAR(30) NOT NULL DEFAULT 'TODOS' CHECK (publico_alvo IN ('TODOS', 'COM_TURMA', 'SEM_TURMA', 'APENAS_LIDERES', 'TURMA_ESPECIFICA')),
    turma_id UUID NULL REFERENCES public.turmas(id) ON DELETE CASCADE,
    dispensavel BOOLEAN NOT NULL DEFAULT true,
    ativo BOOLEAN NOT NULL DEFAULT true,
    expira_em TIMESTAMPTZ NULL,
    criado_por UUID REFERENCES public.usuarios(id) ON DELETE SET NULL DEFAULT auth.uid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT check_comunicado_turma_especifica CHECK (
        (publico_alvo = 'TURMA_ESPECIFICA' AND turma_id IS NOT NULL)
        OR (publico_alvo <> 'TURMA_ESPECIFICA' AND turma_id IS NULL)
    )
);

-- Trigger de atualização automática de updated_at
DROP TRIGGER IF EXISTS trg_comunicados_plataforma_updated_at ON public.comunicados_plataforma;
CREATE TRIGGER trg_comunicados_plataforma_updated_at
    BEFORE UPDATE ON public.comunicados_plataforma
    FOR EACH ROW EXECUTE PROCEDURE public.trg_touch_updated_at();

-- Índices de performance e FK
CREATE INDEX IF NOT EXISTS idx_comunicados_plataforma_ativos
ON public.comunicados_plataforma (ativo, tipo, created_at DESC)
WHERE ativo = true;

CREATE INDEX IF NOT EXISTS idx_comunicados_plataforma_turma_id
ON public.comunicados_plataforma (turma_id)
WHERE turma_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_comunicados_plataforma_criado_por
ON public.comunicados_plataforma (criado_por)
WHERE criado_por IS NOT NULL;

-- RLS Estrito
ALTER TABLE public.comunicados_plataforma ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.comunicados_plataforma FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.comunicados_plataforma TO authenticated;
GRANT ALL ON public.comunicados_plataforma TO service_role;

DROP POLICY IF EXISTS "comunicados_plataforma_select_admin_ou_elegivel" ON public.comunicados_plataforma;
DROP POLICY IF EXISTS "comunicados_plataforma_insert_admin" ON public.comunicados_plataforma;
DROP POLICY IF EXISTS "comunicados_plataforma_update_admin" ON public.comunicados_plataforma;
DROP POLICY IF EXISTS "comunicados_plataforma_delete_admin" ON public.comunicados_plataforma;

CREATE POLICY "comunicados_plataforma_select_admin_ou_elegivel"
ON public.comunicados_plataforma
FOR SELECT
TO authenticated
USING (
    public.is_admin()
    OR (
        ativo = true
        AND (expira_em IS NULL OR expira_em > NOW())
        AND EXISTS (
            SELECT 1
            FROM public.usuarios u
            WHERE u.id = (SELECT auth.uid())
              AND (
                  publico_alvo = 'TODOS'
                  OR (publico_alvo = 'COM_TURMA' AND u.turma_id IS NOT NULL)
                  OR (publico_alvo = 'SEM_TURMA' AND u.turma_id IS NULL)
                  OR (publico_alvo = 'APENAS_LIDERES' AND u.role = 'LIDER')
                  OR (publico_alvo = 'TURMA_ESPECIFICA' AND u.turma_id = comunicados_plataforma.turma_id)
              )
        )
    )
);

CREATE POLICY "comunicados_plataforma_insert_admin"
ON public.comunicados_plataforma
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin());

CREATE POLICY "comunicados_plataforma_update_admin"
ON public.comunicados_plataforma
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

CREATE POLICY "comunicados_plataforma_delete_admin"
ON public.comunicados_plataforma
FOR DELETE
TO authenticated
USING (public.is_admin());


-- =============================================================================
-- BLOCO 3: TABELA public.comunicados_plataforma_dispensas (CROSS-DEVICE)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.comunicados_plataforma_dispensas (
    comunicado_id UUID NOT NULL REFERENCES public.comunicados_plataforma(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE DEFAULT auth.uid(),
    dispensado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (comunicado_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_comunicados_plataforma_dispensas_user_id
ON public.comunicados_plataforma_dispensas (user_id);

-- RLS Estrito
ALTER TABLE public.comunicados_plataforma_dispensas ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.comunicados_plataforma_dispensas FROM PUBLIC, anon;
GRANT SELECT, INSERT, DELETE ON public.comunicados_plataforma_dispensas TO authenticated;
GRANT ALL ON public.comunicados_plataforma_dispensas TO service_role;

DROP POLICY IF EXISTS "comunicados_dispensas_select_own" ON public.comunicados_plataforma_dispensas;
DROP POLICY IF EXISTS "comunicados_dispensas_insert_own" ON public.comunicados_plataforma_dispensas;
DROP POLICY IF EXISTS "comunicados_dispensas_delete_own" ON public.comunicados_plataforma_dispensas;

CREATE POLICY "comunicados_dispensas_select_own"
ON public.comunicados_plataforma_dispensas
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY "comunicados_dispensas_insert_own"
ON public.comunicados_plataforma_dispensas
FOR INSERT
TO authenticated
WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.comunicados_plataforma cp
        WHERE cp.id = comunicado_id
          AND cp.dispensavel = true
    )
);

CREATE POLICY "comunicados_dispensas_delete_own"
ON public.comunicados_plataforma_dispensas
FOR DELETE
TO authenticated
USING (user_id = (SELECT auth.uid()));
