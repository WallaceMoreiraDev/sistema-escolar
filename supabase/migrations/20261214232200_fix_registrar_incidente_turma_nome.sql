-- =============================================================================
-- Migration: Corrige coluna inexistente `t.nome` em registrar_incidente_seguranca
-- Motivo: A tabela `public.turmas` possui apenas `nome_oficial` (não há `nome`),
--         fazendo com que a RPC falhasse silenciosamente ao registrar incidentes
--         de moderação ou anti-abuso vinculados a uma turma.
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
        SELECT t.nome_oficial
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
