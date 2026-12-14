-- =============================================================================
-- Migration: Inbox / Histórico de Notificações In-App (Retenção 30 dias)
-- Descrição:
--   1. Cria tabela `public.notificacoes_usuario` com RLS estrito por `user_id`.
--   2. Cria RPCs `criar_notificacoes_inbox_evento` e `criar_notificacoes_inbox_mural`
--      para popular o histórico de todos os usuários elegíveis (independente de
--      terem Web Push ativado).
--   3. Cria RPC `expurgar_notificacoes_antigas` para remover registros > 30 dias
--      no cron diário (06:00 UTC / 03:00 BRT).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.notificacoes_usuario (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
    tipo TEXT NOT NULL CHECK (tipo IN ('NOVA_ATIVIDADE', 'AVISO_GERAL', 'LEMBRETE_VESPERA', 'SISTEMA')),
    titulo TEXT NOT NULL,
    mensagem TEXT NOT NULL,
    url_destino TEXT NOT NULL DEFAULT '/app/dashboard',
    lida_em TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notificacoes_usuario_user_created
    ON public.notificacoes_usuario (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notificacoes_usuario_unread
    ON public.notificacoes_usuario (user_id)
    WHERE lida_em IS NULL;

ALTER TABLE public.notificacoes_usuario ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Usuários visualizam suas próprias notificações" ON public.notificacoes_usuario;
CREATE POLICY "Usuários visualizam suas próprias notificações"
    ON public.notificacoes_usuario
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Usuários atualizam suas próprias notificações" ON public.notificacoes_usuario;
CREATE POLICY "Usuários atualizam suas próprias notificações"
    ON public.notificacoes_usuario
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Usuários removem suas próprias notificações" ON public.notificacoes_usuario;
CREATE POLICY "Usuários removem suas próprias notificações"
    ON public.notificacoes_usuario
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- =============================================================================
-- RPC: Criar notificações in-app para eventos da turma (service_role only)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.criar_notificacoes_inbox_evento(
    p_turma_id UUID,
    p_grupo_destinatario TEXT,
    p_tipo TEXT,
    p_titulo TEXT,
    p_mensagem TEXT,
    p_url_destino TEXT,
    p_autor_id UUID DEFAULT NULL,
    p_evento_id UUID DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_inserted INTEGER := 0;
BEGIN
    IF COALESCE(auth.role(), '') <> 'service_role' THEN
        RAISE EXCEPTION 'FORBIDDEN: Apenas serviços internos (service_role) podem gerar notificações em lote.'
            USING ERRCODE = '42501';
    END IF;

    IF p_tipo NOT IN ('NOVA_ATIVIDADE', 'LEMBRETE_VESPERA') THEN
        RAISE EXCEPTION 'INVALID_NOTIFICATION_TYPE: Tipo de notificação inválido.'
            USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.notificacoes_usuario (user_id, tipo, titulo, mensagem, url_destino)
    SELECT
        u.id,
        p_tipo,
        p_titulo,
        p_mensagem,
        p_url_destino
    FROM public.usuarios u
    WHERE u.turma_id = p_turma_id
      AND u.onboarding_concluido = true
      AND (
          (p_grupo_destinatario = 'TURMA_A' AND u.subgrupo_turma IN ('TURMA_A', 'GERAL'))
          OR (p_grupo_destinatario = 'TURMA_B' AND u.subgrupo_turma IN ('TURMA_B', 'GERAL'))
          OR (COALESCE(p_grupo_destinatario, 'TODOS') NOT IN ('TURMA_A', 'TURMA_B'))
      )
      AND (
          (p_tipo = 'NOVA_ATIVIDADE' AND (p_autor_id IS NULL OR u.id <> p_autor_id))
          OR (
              p_tipo = 'LEMBRETE_VESPERA'
              AND (
                  p_evento_id IS NULL
                  OR NOT EXISTS (
                      SELECT 1
                      FROM public.usuario_tarefas_concluidas utc
                      WHERE utc.evento_id = p_evento_id
                        AND utc.user_id = u.id
                  )
              )
          )
      );

    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    RETURN v_inserted;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.criar_notificacoes_inbox_evento(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.criar_notificacoes_inbox_evento(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, UUID) TO service_role;

-- =============================================================================
-- RPC: Criar notificações in-app para avisos do Mural Geral (service_role only)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.criar_notificacoes_inbox_mural(
    p_titulo TEXT,
    p_mensagem TEXT,
    p_url_destino TEXT,
    p_autor_id UUID DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_inserted INTEGER := 0;
BEGIN
    IF COALESCE(auth.role(), '') <> 'service_role' THEN
        RAISE EXCEPTION 'FORBIDDEN: Apenas serviços internos (service_role) podem gerar notificações em lote.'
            USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.notificacoes_usuario (user_id, tipo, titulo, mensagem, url_destino)
    SELECT
        u.id,
        'AVISO_GERAL',
        p_titulo,
        p_mensagem,
        p_url_destino
    FROM public.usuarios u
    WHERE u.onboarding_concluido = true
      AND (p_autor_id IS NULL OR u.id <> p_autor_id);

    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    RETURN v_inserted;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.criar_notificacoes_inbox_mural(TEXT, TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.criar_notificacoes_inbox_mural(TEXT, TEXT, TEXT, UUID) TO service_role;

-- =============================================================================
-- RPC: Expurgo de notificações in-app com mais de 30 dias
-- =============================================================================
CREATE OR REPLACE FUNCTION public.expurgar_notificacoes_antigas()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_deleted INTEGER := 0;
BEGIN
    IF NOT public.is_admin() AND COALESCE(auth.role(), '') <> 'service_role' THEN
        RAISE EXCEPTION 'FORBIDDEN: Apenas administradores gerais ou serviços de manutenção podem executar o expurgo.'
            USING ERRCODE = '42501';
    END IF;

    DELETE FROM public.notificacoes_usuario
    WHERE created_at < (NOW() - INTERVAL '30 days');

    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    RETURN v_deleted;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.expurgar_notificacoes_antigas() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.expurgar_notificacoes_antigas() TO authenticated, service_role;
