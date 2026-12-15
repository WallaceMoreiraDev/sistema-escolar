-- =============================================================================
-- Migration: Corrige nomes de colunas reais na RPC obter_crescimento_admin
-- Motivo:
--   1. `public.usuarios` não possui `created_at` (a data de criação do usuário
--      fica em `auth.users.created_at`).
--   2. `public.usuario_tarefas_concluidas` usa `concluido_em` (e não `concluida_em`).
--   3. `public.avisos_gerais` usa `data_postagem` (e não `created_at`).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.obter_crescimento_admin(
    p_start_date TIMESTAMPTZ,
    p_end_date TIMESTAMPTZ,
    p_turma_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_novos_usuarios INTEGER := 0;
    v_novos_eventos INTEGER := 0;
    v_tarefas_concluidas INTEGER := 0;
    v_novos_avisos_mural INTEGER := 0;
    v_bloqueios_seguranca INTEGER := 0;
    v_serie_diaria JSONB := '[]'::jsonb;
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'FORBIDDEN: Apenas administradores gerais podem consultar métricas de crescimento.'
            USING ERRCODE = '42501';
    END IF;

    IF p_start_date IS NULL OR p_end_date IS NULL OR p_end_date < p_start_date THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Intervalo de datas inválido.'
            USING ERRCODE = '22023';
    END IF;

    SELECT COUNT(*) INTO v_novos_usuarios
      FROM public.usuarios u
      JOIN auth.users au ON au.id = u.id
     WHERE au.created_at >= p_start_date
       AND au.created_at <= p_end_date
       AND (p_turma_id IS NULL OR u.turma_id = p_turma_id);

    SELECT COUNT(*) INTO v_novos_eventos
      FROM public.eventos e
     WHERE e.created_at >= p_start_date
       AND e.created_at <= p_end_date
       AND (p_turma_id IS NULL OR e.turma_id = p_turma_id);

    SELECT COUNT(*) INTO v_tarefas_concluidas
      FROM public.usuario_tarefas_concluidas utc
      JOIN public.eventos e ON e.id = utc.evento_id
     WHERE utc.concluido_em >= p_start_date
       AND utc.concluido_em <= p_end_date
       AND (p_turma_id IS NULL OR e.turma_id = p_turma_id);

    SELECT COUNT(*) INTO v_novos_avisos_mural
      FROM public.avisos_gerais ag
     WHERE ag.data_postagem >= p_start_date
       AND ag.data_postagem <= p_end_date;

    SELECT COUNT(*) INTO v_bloqueios_seguranca
      FROM public.logs_seguranca_sistema l
     WHERE l.created_at >= p_start_date
       AND l.created_at <= p_end_date
       AND (p_turma_id IS NULL OR l.turma_id = p_turma_id);

    WITH dias AS (
        SELECT generate_series(
            DATE_TRUNC('day', p_start_date AT TIME ZONE 'America/Sao_Paulo')::date,
            DATE_TRUNC('day', p_end_date AT TIME ZONE 'America/Sao_Paulo')::date,
            INTERVAL '1 day'
        )::date AS dia
    ),
    usuarios_dia AS (
        SELECT (au.created_at AT TIME ZONE 'America/Sao_Paulo')::date AS dia, COUNT(*) AS qtd
          FROM public.usuarios u
          JOIN auth.users au ON au.id = u.id
         WHERE au.created_at >= p_start_date
           AND au.created_at <= p_end_date
           AND (p_turma_id IS NULL OR u.turma_id = p_turma_id)
         GROUP BY 1
    ),
    eventos_dia AS (
        SELECT (e.created_at AT TIME ZONE 'America/Sao_Paulo')::date AS dia, COUNT(*) AS qtd
          FROM public.eventos e
         WHERE e.created_at >= p_start_date
           AND e.created_at <= p_end_date
           AND (p_turma_id IS NULL OR e.turma_id = p_turma_id)
         GROUP BY 1
    ),
    checks_dia AS (
        SELECT (utc.concluido_em AT TIME ZONE 'America/Sao_Paulo')::date AS dia, COUNT(*) AS qtd
          FROM public.usuario_tarefas_concluidas utc
          JOIN public.eventos e ON e.id = utc.evento_id
         WHERE utc.concluido_em >= p_start_date
           AND utc.concluido_em <= p_end_date
           AND (p_turma_id IS NULL OR e.turma_id = p_turma_id)
         GROUP BY 1
    )
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'data', TO_CHAR(d.dia, 'YYYY-MM-DD'),
                'novosUsuarios', COALESCE(ud.qtd, 0),
                'novosEventos', COALESCE(ed.qtd, 0),
                'tarefasConcluidas', COALESCE(cd.qtd, 0)
            )
            ORDER BY d.dia ASC
        ),
        '[]'::jsonb
    )
    INTO v_serie_diaria
    FROM dias d
    LEFT JOIN usuarios_dia ud ON ud.dia = d.dia
    LEFT JOIN eventos_dia ed ON ed.dia = d.dia
    LEFT JOIN checks_dia cd ON cd.dia = d.dia;

    RETURN jsonb_build_object(
        'startDate', p_start_date,
        'endDate', p_end_date,
        'totais', jsonb_build_object(
            'novosUsuarios', v_novos_usuarios,
            'novosEventos', v_novos_eventos,
            'tarefasConcluidas', v_tarefas_concluidas,
            'novosAvisosMural', v_novos_avisos_mural,
            'bloqueiosSeguranca', v_bloqueios_seguranca
        ),
        'serieDiaria', v_serie_diaria
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.obter_crescimento_admin(TIMESTAMPTZ, TIMESTAMPTZ, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.obter_crescimento_admin(TIMESTAMPTZ, TIMESTAMPTZ, UUID) TO authenticated, service_role;
