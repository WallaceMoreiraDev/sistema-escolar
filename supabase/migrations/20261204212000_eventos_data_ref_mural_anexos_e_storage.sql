-- =============================================================================
-- Migration: Etapa 1 (Fase 1) - Data de Referência em Eventos, Múltiplos Anexos
--            no Mural Geral, Ampliação Segura de Formatos e Expurgo Multi-Bucket
--
-- Estratégia Zero Downtime & Segurança Máxima:
-- 1. public.eventos:
--    - Adiciona coluna opcional data_referencia (TIMESTAMPTZ NULL).
--    - Constraint check_eventos_data_referencia_lte_limite (data_referencia <= data_hora_limite).
--    - Índice parcial idx_eventos_turma_data_referencia.
--    - Column-Level Security: GRANT UPDATE (data_referencia) TO authenticated.
-- 2. public.avisos_gerais_anexos:
--    - Tabela dedicada para múltiplos anexos físicos do Mural Geral (máx. 5 MB).
--    - RLS estrito: SELECT para authenticated; INSERT/UPDATE/DELETE apenas ADMIN.
--    - Backfill idempotente a partir das colunas legadas de public.avisos_gerais
--      (sem remover imagem_url / imagem_storage_path para manter zero downtime).
-- 3. Buckets Privados (eventos-anexos e mural-anexos):
--    - Allowlist segura unificada de 14 MIME types (imagens, PDF, Office, CSV, TXT, ZIP).
--    - Estritamente proibidos SVG, HTML, JS ou executáveis.
--    - Expande public.eventos_anexos.mime_type para VARCHAR(150) (comporta Office MIME).
-- 4. Fila Anti-Órfãos Multi-Bucket (storage_deletion_queue) e RPCs de Expurgo:
--    - Adiciona bucket_name VARCHAR(100) NOT NULL DEFAULT 'eventos-anexos'.
--    - Atualiza trigger de eventos_anexos e cria trigger em avisos_gerais_anexos.
--    - Mantém retrocompatibilidade de expurgar_anexos_antigos_eventos() (drena apenas eventos-anexos).
--    - Cria nova RPC expurgar_anexos_sistema() retornando (bucket_name TEXT, storage_path TEXT).
-- =============================================================================


-- =============================================================================
-- BLOCO 1: DATA DE REFERÊNCIA / INÍCIO OPCIONAL EM public.eventos
-- =============================================================================

-- 1.1 Adiciona coluna opcional data_referencia
ALTER TABLE public.eventos
  ADD COLUMN IF NOT EXISTS data_referencia TIMESTAMPTZ NULL;

-- 1.2 Constraint de integridade temporal (idempotente)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'check_eventos_data_referencia_lte_limite'
  ) THEN
    ALTER TABLE public.eventos
      ADD CONSTRAINT check_eventos_data_referencia_lte_limite
      CHECK (data_referencia IS NULL OR data_referencia <= data_hora_limite);
  END IF;
END $$;

-- 1.3 Índice parcial para consultas por período de referência
CREATE INDEX IF NOT EXISTS idx_eventos_turma_data_referencia
ON public.eventos (turma_id, data_referencia)
WHERE data_referencia IS NOT NULL;

-- 1.4 Column-Level Security (CLS): permite edição de data_referencia via RLS (líder/admin)
GRANT UPDATE (data_referencia) ON public.eventos TO authenticated;


-- =============================================================================
-- BLOCO 2: UNIFICAÇÃO DE MÚLTIPLOS ANEXOS PARA O MURAL GERAL
-- =============================================================================

-- 2.1 Criação da tabela public.avisos_gerais_anexos
CREATE TABLE IF NOT EXISTS public.avisos_gerais_anexos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    aviso_id UUID NOT NULL REFERENCES public.avisos_gerais(id) ON DELETE CASCADE,
    nome_arquivo VARCHAR(255) NOT NULL,
    storage_path TEXT NOT NULL UNIQUE,
    tamanho_bytes INTEGER NOT NULL CHECK (tamanho_bytes > 0 AND tamanho_bytes <= 5242880),
    mime_type VARCHAR(150) NOT NULL,
    criado_por UUID REFERENCES public.usuarios(id) ON DELETE SET NULL DEFAULT auth.uid(),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 2.2 Índices de performance e integridade de FK
CREATE INDEX IF NOT EXISTS idx_avisos_gerais_anexos_aviso_id
ON public.avisos_gerais_anexos (aviso_id);

CREATE INDEX IF NOT EXISTS idx_avisos_gerais_anexos_criado_por
ON public.avisos_gerais_anexos (criado_por)
WHERE criado_por IS NOT NULL;

-- 2.3 Habilitação de RLS e permissões estritas
ALTER TABLE public.avisos_gerais_anexos ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.avisos_gerais_anexos FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.avisos_gerais_anexos TO authenticated;

DROP POLICY IF EXISTS "avisos_gerais_anexos_select_authenticated" ON public.avisos_gerais_anexos;
DROP POLICY IF EXISTS "avisos_gerais_anexos_insert_admin" ON public.avisos_gerais_anexos;
DROP POLICY IF EXISTS "avisos_gerais_anexos_update_admin" ON public.avisos_gerais_anexos;
DROP POLICY IF EXISTS "avisos_gerais_anexos_delete_admin" ON public.avisos_gerais_anexos;

-- SELECT: qualquer usuário autenticado pode ler os anexos dos avisos gerais
CREATE POLICY "avisos_gerais_anexos_select_authenticated"
ON public.avisos_gerais_anexos
FOR SELECT
TO authenticated
USING (true);

-- INSERT: exclusivamente administradores gerais, validando autoria
CREATE POLICY "avisos_gerais_anexos_insert_admin"
ON public.avisos_gerais_anexos
FOR INSERT
TO authenticated
WITH CHECK (
    public.is_admin()
    AND (criado_por = (SELECT auth.uid()) OR criado_por IS NULL)
);

-- UPDATE: exclusivamente administradores gerais
CREATE POLICY "avisos_gerais_anexos_update_admin"
ON public.avisos_gerais_anexos
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- DELETE: exclusivamente administradores gerais
CREATE POLICY "avisos_gerais_anexos_delete_admin"
ON public.avisos_gerais_anexos
FOR DELETE
TO authenticated
USING (public.is_admin());

-- 2.4 Backfill idempotente a partir das colunas legadas de public.avisos_gerais
-- Nota: As colunas imagem_url e imagem_storage_path permanecem intactas para Zero Downtime.
INSERT INTO public.avisos_gerais_anexos (
    aviso_id,
    nome_arquivo,
    storage_path,
    tamanho_bytes,
    mime_type,
    criado_por,
    created_at
)
SELECT
    ag.id AS aviso_id,
    LEFT(
        COALESCE(
            NULLIF(TRIM(substring(ag.imagem_storage_path FROM '[^/]+$')), ''),
            'imagem-aviso.jpg'
        ),
        255
    ) AS nome_arquivo,
    ag.imagem_storage_path AS storage_path,
    CASE
        WHEN (so.metadata->>'size') ~ '^[0-9]+$'
         AND (so.metadata->>'size')::bigint > 0
         AND (so.metadata->>'size')::bigint <= 5242880
        THEN (so.metadata->>'size')::integer
        ELSE 1
    END AS tamanho_bytes,
    LEFT(
        COALESCE(
            NULLIF(TRIM(so.metadata->>'mimetype'), ''),
            'image/jpeg'
        ),
        150
    ) AS mime_type,
    NULL AS criado_por,
    COALESCE(ag.data_postagem, NOW()) AS created_at
FROM public.avisos_gerais ag
LEFT JOIN storage.objects so
  ON so.bucket_id = 'mural-anexos'
 AND so.name = ag.imagem_storage_path
WHERE ag.imagem_storage_path IS NOT NULL
  AND TRIM(ag.imagem_storage_path) <> ''
ON CONFLICT (storage_path) DO NOTHING;


-- =============================================================================
-- BLOCO 3: AMPLIAÇÃO SEGURA DE FORMATOS NOS BUCKETS PRIVADOS E MIME_TYPE
-- =============================================================================

-- 3.1 Atualiza allowlist unificada e cota estrita de 5 MB nos buckets eventos-anexos e mural-anexos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
(
    'eventos-anexos',
    'eventos-anexos',
    false,
    5242880,
    ARRAY[
        'image/jpeg',
        'image/png',
        'image/webp',
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        'text/csv',
        'text/plain',
        'application/zip',
        'application/x-zip-compressed'
    ]
),
(
    'mural-anexos',
    'mural-anexos',
    false,
    5242880,
    ARRAY[
        'image/jpeg',
        'image/png',
        'image/webp',
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        'text/csv',
        'text/plain',
        'application/zip',
        'application/x-zip-compressed'
    ]
)
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3.2 Expande mime_type em public.eventos_anexos para comportar MIME types longos do Office (ex: .pptx = 73 chars)
ALTER TABLE public.eventos_anexos
  ALTER COLUMN mime_type TYPE VARCHAR(150);


-- =============================================================================
-- BLOCO 4: EVOLUÇÃO DA FILA ANTI-ÓRFÃOS E RPC DE EXPURGO MULTI-BUCKET
-- =============================================================================

-- 4.1 Adiciona coluna bucket_name na tabela de fila de exclusão física
ALTER TABLE public.storage_deletion_queue
  ADD COLUMN IF NOT EXISTS bucket_name VARCHAR(100) NOT NULL DEFAULT 'eventos-anexos';

CREATE INDEX IF NOT EXISTS idx_storage_deletion_queue_bucket_name
ON public.storage_deletion_queue (bucket_name);

-- 4.2 Atualiza trigger de eventos_anexos para gravar bucket_name explicitamente
CREATE OR REPLACE FUNCTION public.enqueue_deleted_attachment()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.storage_deletion_queue (bucket_name, storage_path)
  VALUES ('eventos-anexos', OLD.storage_path);
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_enqueue_deleted_attachment ON public.eventos_anexos;
CREATE TRIGGER trg_enqueue_deleted_attachment
  BEFORE DELETE ON public.eventos_anexos
  FOR EACH ROW EXECUTE PROCEDURE public.enqueue_deleted_attachment();

-- 4.3 Cria trigger em avisos_gerais_anexos para limpeza física em deleção direta ou CASCADE
CREATE OR REPLACE FUNCTION public.enqueue_deleted_notice_attachment()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.storage_deletion_queue (bucket_name, storage_path)
  VALUES ('mural-anexos', OLD.storage_path);
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_enqueue_deleted_notice_attachment ON public.avisos_gerais_anexos;
CREATE TRIGGER trg_enqueue_deleted_notice_attachment
  BEFORE DELETE ON public.avisos_gerais_anexos
  FOR EACH ROW EXECUTE PROCEDURE public.enqueue_deleted_notice_attachment();

-- 4.4 Mantém retrocompatibilidade da RPC legada (drenando apenas bucket eventos-anexos)
CREATE OR REPLACE FUNCTION public.expurgar_anexos_antigos_eventos()
RETURNS TABLE (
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

    -- 1. Exclui os anexos físicos cujas atividades expiraram há mais de 7 dias
    -- O trigger trg_enqueue_deleted_attachment enfileira automaticamente em storage_deletion_queue ('eventos-anexos')
    DELETE FROM public.eventos_anexos ea
    WHERE ea.evento_id IN (
        SELECT e.id FROM public.eventos e
        WHERE e.data_hora_limite < (NOW() - INTERVAL '7 days')
    );

    -- 2. Drena e retorna apenas os storage_path do bucket eventos-anexos (preservando fila de outros buckets)
    RETURN QUERY
    WITH drenados AS (
        DELETE FROM public.storage_deletion_queue
        WHERE storage_deletion_queue.bucket_name = 'eventos-anexos'
        RETURNING storage_deletion_queue.storage_path
    )
    SELECT DISTINCT d.storage_path FROM drenados d;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.expurgar_anexos_antigos_eventos() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.expurgar_anexos_antigos_eventos() TO authenticated, service_role;

-- 4.5 Nova RPC multi-bucket para o Cron do Backend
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

    -- 2. Drena atomicamente toda a fila de deleção multi-bucket (sem duplicatas)
    RETURN QUERY
    WITH drenados AS (
        DELETE FROM public.storage_deletion_queue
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
