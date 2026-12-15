-- =============================================================================
-- Migration: Logs de Segurança / Incidentes + Diagnóstico de Storage do Sistema
-- Descrição:
--   1. Cria tabela `public.logs_seguranca_sistema` para registrar bloqueios de
--      moderação (filtro local / IA) e bloqueios anti-abuso (spam de eventos e
--      excesso de uploads no Storage) com identificação de usuário e turma.
--   2. RLS estrito: somente ADMIN geral pode consultar os logs.
--   3. Cria RPC `registrar_incidente_seguranca` para registro seguro com
--      resolução automática de `usuario_nome` e `turma_nome`.
--   4. Cria RPC `obter_resumo_storage_sistema` para o diagnóstico de Saúde &
--      Segurança no Painel Admin.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.logs_seguranca_sistema (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tipo TEXT NOT NULL CHECK (tipo IN ('MODERATION_BLOCKED', 'STORAGE_ABUSE_BLOCKED', 'EVENT_SPAM_BLOCKED')),
    user_id UUID NULL REFERENCES public.usuarios(id) ON DELETE SET NULL,
    usuario_nome TEXT NOT NULL DEFAULT 'Usuário desconhecido',
    turma_id UUID NULL REFERENCES public.turmas(id) ON DELETE SET NULL,
    turma_nome TEXT NULL,
    recurso TEXT NOT NULL DEFAULT 'SISTEMA',
    motivo TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_logs_seguranca_created_at
    ON public.logs_seguranca_sistema (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_logs_seguranca_tipo_created
    ON public.logs_seguranca_sistema (tipo, created_at DESC);

ALTER TABLE public.logs_seguranca_sistema ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Apenas ADMIN geral visualiza logs de segurança" ON public.logs_seguranca_sistema;
CREATE POLICY "Apenas ADMIN geral visualiza logs de segurança"
    ON public.logs_seguranca_sistema
    FOR SELECT
    TO authenticated
    USING (public.is_admin());

-- =============================================================================
-- RPC: Registra incidente de segurança resolvendo nome de usuário e turma
-- =============================================================================
CREATE OR REPLACE FUNCTION public.registrar_incidente_seguranca(
    p_tipo TEXT,
    p_user_id UUID,
    p_turma_id UUID DEFAULT NULL,
    p_recurso TEXT DEFAULT 'EVENTO',
    p_motivo TEXT DEFAULT ''
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_usuario_nome TEXT := 'Usuário desconhecido';
    v_turma_id UUID := p_turma_id;
    v_turma_nome TEXT := NULL;
BEGIN
    IF COALESCE(auth.role(), '') <> 'service_role' AND auth.uid() IS NULL THEN
        RAISE EXCEPTION 'UNAUTHORIZED: Autenticação necessária.'
            USING ERRCODE = '42501';
    END IF;

    IF p_tipo NOT IN ('MODERATION_BLOCKED', 'STORAGE_ABUSE_BLOCKED', 'EVENT_SPAM_BLOCKED') THEN
        RAISE EXCEPTION 'INVALID_INCIDENT_TYPE: Tipo de incidente inválido.'
            USING ERRCODE = '22023';
    END IF;

    IF p_user_id IS NOT NULL THEN
        SELECT u.nome, COALESCE(v_turma_id, u.turma_id)
          INTO v_usuario_nome, v_turma_id
        FROM public.usuarios u
        WHERE u.id = p_user_id;
    END IF;

    IF v_turma_id IS NOT NULL THEN
        SELECT COALESCE(t.nome_oficial, t.nome)
          INTO v_turma_nome
        FROM public.turmas t
        WHERE t.id = v_turma_id;
    END IF;

    INSERT INTO public.logs_seguranca_sistema (
        tipo,
        user_id,
        usuario_nome,
        turma_id,
        turma_nome,
        recurso,
        motivo
    )
    VALUES (
        p_tipo,
        p_user_id,
        COALESCE(NULLIF(TRIM(v_usuario_nome), ''), 'Usuário desconhecido'),
        v_turma_id,
        v_turma_nome,
        COALESCE(NULLIF(TRIM(LEFT(p_recurso, 60)), ''), 'SISTEMA'),
        COALESCE(LEFT(TRIM(p_motivo), 500), '')
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.registrar_incidente_seguranca(TEXT, UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_incidente_seguranca(TEXT, UUID, UUID, TEXT, TEXT) TO authenticated, service_role;

-- =============================================================================
-- RPC: Resumo de Storage e Fila de Expurgo para Diagnóstico Admin
-- =============================================================================
CREATE OR REPLACE FUNCTION public.obter_resumo_storage_sistema()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_total_eventos_anexos INTEGER := 0;
    v_eventos_anexos_expirados INTEGER := 0;
    v_total_mural_anexos INTEGER := 0;
    v_fila_delecao_pendente INTEGER := 0;
BEGIN
    IF NOT public.is_admin() AND COALESCE(auth.role(), '') <> 'service_role' THEN
        RAISE EXCEPTION 'FORBIDDEN: Apenas administradores gerais podem consultar o resumo de storage.'
            USING ERRCODE = '42501';
    END IF;

    SELECT COUNT(*) INTO v_total_eventos_anexos FROM public.eventos_anexos;
    SELECT COUNT(*) INTO v_eventos_anexos_expirados
      FROM public.eventos_anexos ea
      JOIN public.eventos e ON e.id = ea.evento_id
     WHERE e.data_hora_limite < (NOW() - INTERVAL '7 days');
    SELECT COUNT(*) INTO v_total_mural_anexos FROM public.avisos_gerais_anexos;
    SELECT COUNT(*) INTO v_fila_delecao_pendente FROM public.storage_deletion_queue;

    RETURN jsonb_build_object(
        'totalEventosAnexos', v_total_eventos_anexos,
        'totalEventosAnexosExpirados', v_eventos_anexos_expirados,
        'totalMuralAnexos', v_total_mural_anexos,
        'filaDelecaoPendente', v_fila_delecao_pendente
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.obter_resumo_storage_sistema() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.obter_resumo_storage_sistema() TO authenticated, service_role;
