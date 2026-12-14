-- =============================================================================
-- Migration: Corrige bloqueio do safeupdate na RPC expurgar_anexos_sistema()
-- Motivo: O Postgres do Supabase Cloud utiliza a extensão safeupdate, que
--         proíbe DELETE sem cláusula WHERE. O passo 2 executava
--         `DELETE FROM public.storage_deletion_queue` sem WHERE, causando
--         rollback silencioso de todo o expurgo diário de anexos.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.expurgar_anexos_sistema()
RETURNS TABLE (
    bucket_name TEXT,
    storage_path TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Validação de segurança: apenas ADMIN geral ou service_role podem executar o expurgo
    IF NOT public.is_admin() AND COALESCE(auth.role(), '') <> 'service_role' THEN
        RAISE EXCEPTION 'FORBIDDEN: Apenas administradores gerais ou serviços de manutenção podem executar o expurgo de anexos.'
            USING ERRCODE = '42501';
    END IF;

    -- 1. Exclui os anexos físicos de eventos expirados há mais de 7 dias
    --    (Anexos de avisos_gerais_anexos permanecem intactos até exclusão manual do aviso)
    DELETE FROM public.eventos_anexos ea
    WHERE ea.evento_id IN (
        SELECT e.id FROM public.eventos e
        WHERE e.data_hora_limite < (NOW() - INTERVAL '7 days')
    );

    -- 2. Drena atomicamente toda a fila de deleção multi-bucket (sem duplicatas),
    --    incluindo cláusula WHERE explícita para compatibilidade com safeupdate
    RETURN QUERY
    WITH drenados AS (
        DELETE FROM public.storage_deletion_queue
        WHERE id IS NOT NULL
        RETURNING
            storage_deletion_queue.bucket_name,
            storage_deletion_queue.storage_path
    )
    SELECT DISTINCT
        d.bucket_name::TEXT,
        d.storage_path
    FROM drenados d;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.expurgar_anexos_sistema() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.expurgar_anexos_sistema() TO authenticated, service_role;
