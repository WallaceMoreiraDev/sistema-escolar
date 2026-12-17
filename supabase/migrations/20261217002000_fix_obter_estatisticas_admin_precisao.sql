-- =============================================================================
-- Migration: Precisão e métricas adicionais em obter_estatisticas_admin
-- Motivo:
--   1. Alinhar `porPlataforma` a `dispositivosPush` (COUNT(ps.id) com fallback
--      explícito para 'web' quando plataforma for NULL ou inesperada).
--   2. Exigir `ue.turma_id IS NOT NULL` em `subgrupos` (mapeando NULL/inesperado
--      para 'GERAL') para que geral + turmaA + turmaB === vinculadosTurma.
--   3. Adicionar `ativos30d` (COUNT(DISTINCT user_id) em 30 dias) em `resumo`.
--   4. Adicionar `ultimoEventoEm` (MAX(created_at) histórico) em `porTurma`.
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
            COUNT(*) FILTER (
                WHERE ue.turma_id IS NOT NULL
                  AND (ue.subgrupo_turma IS NULL OR ue.subgrupo_turma NOT IN ('TURMA_A', 'TURMA_B'))
            )::INT AS subgrupo_geral,
            COUNT(*) FILTER (
                WHERE ue.turma_id IS NOT NULL AND ue.subgrupo_turma = 'TURMA_A'
            )::INT AS subgrupo_turma_a,
            COUNT(*) FILTER (
                WHERE ue.turma_id IS NOT NULL AND ue.subgrupo_turma = 'TURMA_B'
            )::INT AS subgrupo_turma_b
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
            COUNT(DISTINCT s.user_id) FILTER (WHERE s.updated_at >= NOW() - INTERVAL '7 days')::INT AS ativos_7d,
            COUNT(DISTINCT s.user_id)::INT AS ativos_30d
        FROM auth.sessions s
        INNER JOIN usuarios_escopo ue ON ue.id = s.user_id
        WHERE s.updated_at >= NOW() - INTERVAL '30 days'
    ),
    resumo_checklist AS (
        SELECT
            COUNT(*)::INT AS total_checks,
            COUNT(DISTINCT utc.user_id)::INT AS usuarios_usando_checklist
        FROM public.usuario_tarefas_concluidas utc
        INNER JOIN usuarios_escopo ue ON ue.id = utc.user_id
    ),
    push_escopo AS (
        SELECT
            ps.id,
            ps.user_id,
            ps.is_pwa_standalone,
            CASE
                WHEN ps.plataforma IN ('android', 'ios', 'desktop') THEN ps.plataforma
                ELSE 'web'
            END AS plataforma_norm
        FROM public.push_subscriptions ps
        INNER JOIN usuarios_escopo ue ON ue.id = ps.user_id
    ),
    resumo_push AS (
        SELECT
            COUNT(DISTINCT pe.user_id)::INT AS usuarios_com_push,
            COUNT(pe.id)::INT AS dispositivos_push,
            COUNT(DISTINCT pe.user_id) FILTER (WHERE pe.is_pwa_standalone = true)::INT AS usuarios_pwa_instalado,
            COUNT(pe.id) FILTER (WHERE pe.plataforma_norm = 'android')::INT AS plat_android,
            COUNT(pe.id) FILTER (WHERE pe.plataforma_norm = 'ios')::INT AS plat_ios,
            COUNT(pe.id) FILTER (WHERE pe.plataforma_norm = 'desktop')::INT AS plat_desktop,
            COUNT(pe.id) FILTER (WHERE pe.plataforma_norm = 'web')::INT AS plat_web
        FROM push_escopo pe
    )
    SELECT jsonb_build_object(
        'totalUsuarios', ru.total_usuarios,
        'comOnboarding', ru.com_onboarding,
        'vinculadosTurma', ru.vinculados_turma,
        'totalTurmas', rt.total_turmas,
        'ativos24h', rs.ativos_24h,
        'ativos72h', rs.ativos_72h,
        'ativos7d', rs.ativos_7d,
        'ativos30d', rs.ativos_30d,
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
    eventos_por_turma AS (
        SELECT
            e.turma_id,
            COUNT(*) FILTER (WHERE e.created_at >= NOW() - INTERVAL '7 days')::INT AS eventos_criados_7d,
            MAX(e.created_at) AS ultimo_evento_em
        FROM public.eventos e
        WHERE p_turma_id IS NULL OR e.turma_id = p_turma_id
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
            COALESCE(ev.eventos_criados_7d, 0) AS eventos_criados_7d,
            ev.ultimo_evento_em
        FROM public.turmas t
        LEFT JOIN alunos_por_turma a ON a.turma_id = t.id
        LEFT JOIN ativos_7d_por_turma act ON act.turma_id = t.id
        LEFT JOIN checklist_por_turma c ON c.turma_id = t.id
        LEFT JOIN push_por_turma p ON p.turma_id = t.id
        LEFT JOIN eventos_por_turma ev ON ev.turma_id = t.id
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
                'eventosCriados7d', ta.eventos_criados_7d,
                'ultimoEventoEm', ta.ultimo_evento_em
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
