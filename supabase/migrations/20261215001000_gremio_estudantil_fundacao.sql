-- ============================================================================
-- Migration: Fundação do Grêmio Estudantil (Parte 1)
-- Descrição:
--   1. Expande enum public.aviso_remetente com 'Grêmio Estudantil'
--   2. Cria tabelas public.gremios, public.gremio_cargos e public.gremio_membros
--   3. Adiciona coluna gremio_id em public.avisos_gerais
--   4. Cria função public.usuario_tem_permissao_gremio e RPC public.buscar_usuarios_para_gremio
--   5. Configura RLS completo (tabelas + avisos_gerais + storage mural-anexos)
--   6. Seed idempotente de 1 registro inicial em public.gremios (ativo = false)
-- ============================================================================

-- 1. Expansão do enum aviso_remetente
ALTER TYPE public.aviso_remetente ADD VALUE IF NOT EXISTS 'Grêmio Estudantil';

-- 2. Tabela principal: public.gremios
CREATE TABLE IF NOT EXISTS public.gremios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL DEFAULT 'Grêmio Estudantil',
  nome_chapa TEXT,
  bio TEXT,
  ativo BOOLEAN NOT NULL DEFAULT false,
  logo_url TEXT,
  logo_storage_path TEXT,
  links JSONB NOT NULL DEFAULT '[]'::jsonb,
  lider_principal_id UUID REFERENCES public.usuarios(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Tabela de cargos livres: public.gremio_cargos
CREATE TABLE IF NOT EXISTS public.gremio_cargos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gremio_id UUID NOT NULL REFERENCES public.gremios(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  ordem INT NOT NULL DEFAULT 0,
  pode_publicar_avisos BOOLEAN NOT NULL DEFAULT false,
  pode_criar_enquetes BOOLEAN NOT NULL DEFAULT false,
  pode_editar_perfil BOOLEAN NOT NULL DEFAULT false,
  pode_gerenciar_membros BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gremio_cargos_gremio_id
  ON public.gremio_cargos(gremio_id);

-- 4. Tabela de membros: public.gremio_membros
CREATE TABLE IF NOT EXISTS public.gremio_membros (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gremio_id UUID NOT NULL REFERENCES public.gremios(id) ON DELETE CASCADE,
  usuario_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  cargo_id UUID NOT NULL REFERENCES public.gremio_cargos(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT gremio_membros_gremio_usuario_unique UNIQUE (gremio_id, usuario_id)
);

CREATE INDEX IF NOT EXISTS idx_gremio_membros_gremio_id
  ON public.gremio_membros(gremio_id);
CREATE INDEX IF NOT EXISTS idx_gremio_membros_usuario_id
  ON public.gremio_membros(usuario_id);

-- 5. Coluna gremio_id em public.avisos_gerais
ALTER TABLE public.avisos_gerais
  ADD COLUMN IF NOT EXISTS gremio_id UUID REFERENCES public.gremios(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_avisos_gerais_gremio_id
  ON public.avisos_gerais(gremio_id);

-- 6. Função utilitária de verificação de permissão no Grêmio
CREATE OR REPLACE FUNCTION public.usuario_tem_permissao_gremio(
  p_gremio_id UUID,
  p_permissao TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL OR p_gremio_id IS NULL THEN
    RETURN false;
  END IF;

  -- Administrador geral da plataforma tem acesso irrestrito
  IF public.is_admin() THEN
    RETURN true;
  END IF;

  -- Líder principal nomeado pelo Admin tem todas as permissões do Grêmio
  IF EXISTS (
    SELECT 1
    FROM public.gremios g
    WHERE g.id = p_gremio_id
      AND g.lider_principal_id = v_uid
  ) THEN
    RETURN true;
  END IF;

  -- Verifica permissão específica no cargo do membro
  RETURN EXISTS (
    SELECT 1
    FROM public.gremio_membros gm
    JOIN public.gremio_cargos gc ON gc.id = gm.cargo_id
    WHERE gm.gremio_id = p_gremio_id
      AND gm.usuario_id = v_uid
      AND (
        (p_permissao = 'avisos' AND gc.pode_publicar_avisos = true)
        OR (p_permissao = 'enquetes' AND gc.pode_criar_enquetes = true)
        OR (p_permissao = 'perfil' AND gc.pode_editar_perfil = true)
        OR (p_permissao = 'membros' AND gc.pode_gerenciar_membros = true)
        OR (p_permissao = 'qualquer')
      )
  );
END;
$$;

-- 7. RPC para busca segura de usuários (sem PII sensível) para nomeação/membros do Grêmio
CREATE OR REPLACE FUNCTION public.buscar_usuarios_para_gremio(
  p_termo TEXT
)
RETURNS TABLE (
  id UUID,
  nome TEXT,
  turma_nome TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_termo TEXT := trim(COALESCE(p_termo, ''));
  v_autorizado BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Não autenticado' USING ERRCODE = '42501';
  END IF;

  IF public.is_admin() THEN
    v_autorizado := true;
  ELSIF EXISTS (
    SELECT 1
    FROM public.gremios g
    WHERE public.usuario_tem_permissao_gremio(g.id, 'membros')
  ) THEN
    v_autorizado := true;
  END IF;

  IF NOT v_autorizado THEN
    RAISE EXCEPTION 'Sem permissão para buscar usuários do grêmio' USING ERRCODE = '42501';
  END IF;

  IF length(v_termo) < 2 THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    u.id,
    u.nome,
    t.nome_oficial AS turma_nome
  FROM public.usuarios u
  LEFT JOIN public.turmas t ON t.id = u.turma_id
  WHERE u.onboarding_concluido = true
    AND u.nome ILIKE '%' || v_termo || '%'
  ORDER BY u.nome ASC
  LIMIT 10;
END;
$$;

-- 8. Row Level Security (RLS)
ALTER TABLE public.gremios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gremio_cargos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gremio_membros ENABLE ROW LEVEL SECURITY;

-- Policies de public.gremios
DROP POLICY IF EXISTS "gremios_select_authenticated" ON public.gremios;
CREATE POLICY "gremios_select_authenticated"
  ON public.gremios
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "gremios_insert_admin" ON public.gremios;
CREATE POLICY "gremios_insert_admin"
  ON public.gremios
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "gremios_update_authorized" ON public.gremios;
CREATE POLICY "gremios_update_authorized"
  ON public.gremios
  FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    OR public.usuario_tem_permissao_gremio(id, 'perfil')
  )
  WITH CHECK (
    public.is_admin()
    OR public.usuario_tem_permissao_gremio(id, 'perfil')
  );

DROP POLICY IF EXISTS "gremios_delete_admin" ON public.gremios;
CREATE POLICY "gremios_delete_admin"
  ON public.gremios
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Policies de public.gremio_cargos
DROP POLICY IF EXISTS "gremio_cargos_select_authenticated" ON public.gremio_cargos;
CREATE POLICY "gremio_cargos_select_authenticated"
  ON public.gremio_cargos
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "gremio_cargos_manage_authorized" ON public.gremio_cargos;
CREATE POLICY "gremio_cargos_manage_authorized"
  ON public.gremio_cargos
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR public.usuario_tem_permissao_gremio(gremio_id, 'membros')
  )
  WITH CHECK (
    public.is_admin()
    OR public.usuario_tem_permissao_gremio(gremio_id, 'membros')
  );

-- Policies de public.gremio_membros
DROP POLICY IF EXISTS "gremio_membros_select_authenticated" ON public.gremio_membros;
CREATE POLICY "gremio_membros_select_authenticated"
  ON public.gremio_membros
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "gremio_membros_manage_authorized" ON public.gremio_membros;
CREATE POLICY "gremio_membros_manage_authorized"
  ON public.gremio_membros
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR public.usuario_tem_permissao_gremio(gremio_id, 'membros')
  )
  WITH CHECK (
    public.is_admin()
    OR public.usuario_tem_permissao_gremio(gremio_id, 'membros')
  );

-- Policies adicionais em public.avisos_gerais para membros do Grêmio com permissão 'avisos'
DROP POLICY IF EXISTS "avisos_gerais_gremio_insert" ON public.avisos_gerais;
CREATE POLICY "avisos_gerais_gremio_insert"
  ON public.avisos_gerais
  FOR INSERT
  TO authenticated
  WITH CHECK (
    gremio_id IS NOT NULL
    AND public.usuario_tem_permissao_gremio(gremio_id, 'avisos')
  );

DROP POLICY IF EXISTS "avisos_gerais_gremio_update" ON public.avisos_gerais;
CREATE POLICY "avisos_gerais_gremio_update"
  ON public.avisos_gerais
  FOR UPDATE
  TO authenticated
  USING (
    gremio_id IS NOT NULL
    AND public.usuario_tem_permissao_gremio(gremio_id, 'avisos')
  )
  WITH CHECK (
    gremio_id IS NOT NULL
    AND public.usuario_tem_permissao_gremio(gremio_id, 'avisos')
  );

DROP POLICY IF EXISTS "avisos_gerais_gremio_delete" ON public.avisos_gerais;
CREATE POLICY "avisos_gerais_gremio_delete"
  ON public.avisos_gerais
  FOR DELETE
  TO authenticated
  USING (
    gremio_id IS NOT NULL
    AND public.usuario_tem_permissao_gremio(gremio_id, 'avisos')
  );

-- Policies adicionais em public.avisos_gerais_anexos para avisos do Grêmio
DROP POLICY IF EXISTS "avisos_gerais_anexos_gremio_insert" ON public.avisos_gerais_anexos;
CREATE POLICY "avisos_gerais_anexos_gremio_insert"
  ON public.avisos_gerais_anexos
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.avisos_gerais ag
      WHERE ag.id = aviso_id
        AND ag.gremio_id IS NOT NULL
        AND public.usuario_tem_permissao_gremio(ag.gremio_id, 'avisos')
    )
  );

DROP POLICY IF EXISTS "avisos_gerais_anexos_gremio_delete" ON public.avisos_gerais_anexos;
CREATE POLICY "avisos_gerais_anexos_gremio_delete"
  ON public.avisos_gerais_anexos
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.avisos_gerais ag
      WHERE ag.id = aviso_id
        AND ag.gremio_id IS NOT NULL
        AND public.usuario_tem_permissao_gremio(ag.gremio_id, 'avisos')
    )
  );

-- Policies adicionais no bucket mural-anexos para upload/exclusão de logo e anexos do Grêmio
DROP POLICY IF EXISTS "mural_anexos_gremio_insert" ON storage.objects;
CREATE POLICY "mural_anexos_gremio_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'mural-anexos'
    AND (name LIKE 'gremio/%' OR name LIKE 'avisos/%')
    AND EXISTS (
      SELECT 1
      FROM public.gremios g
      WHERE public.usuario_tem_permissao_gremio(g.id, 'perfil')
         OR public.usuario_tem_permissao_gremio(g.id, 'avisos')
    )
  );

DROP POLICY IF EXISTS "mural_anexos_gremio_update" ON storage.objects;
CREATE POLICY "mural_anexos_gremio_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'mural-anexos'
    AND (name LIKE 'gremio/%' OR name LIKE 'avisos/%')
    AND EXISTS (
      SELECT 1
      FROM public.gremios g
      WHERE public.usuario_tem_permissao_gremio(g.id, 'perfil')
         OR public.usuario_tem_permissao_gremio(g.id, 'avisos')
    )
  );

DROP POLICY IF EXISTS "mural_anexos_gremio_delete" ON storage.objects;
CREATE POLICY "mural_anexos_gremio_delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'mural-anexos'
    AND (name LIKE 'gremio/%' OR name LIKE 'avisos/%')
    AND EXISTS (
      SELECT 1
      FROM public.gremios g
      WHERE public.usuario_tem_permissao_gremio(g.id, 'perfil')
         OR public.usuario_tem_permissao_gremio(g.id, 'avisos')
    )
  );

-- 9. Seed idempotente do registro inicial do Grêmio (inativo por padrão)
INSERT INTO public.gremios (nome, ativo)
SELECT 'Grêmio Estudantil', false
WHERE NOT EXISTS (SELECT 1 FROM public.gremios);
