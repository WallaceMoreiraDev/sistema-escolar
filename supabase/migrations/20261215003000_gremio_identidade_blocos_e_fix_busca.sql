-- ============================================================================
-- Migration: Evolução Visual & Blocos Modulares do Grêmio + Fix RPC de Busca
-- ============================================================================

-- 1. Corrige incompatibilidade VARCHAR vs TEXT na RPC buscar_usuarios_para_gremio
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
    u.nome::TEXT,
    t.nome_oficial::TEXT AS turma_nome
  FROM public.usuarios u
  LEFT JOIN public.turmas t ON t.id = u.turma_id
  WHERE u.onboarding_concluido = true
    AND u.nome ILIKE '%' || v_termo || '%'
  ORDER BY u.nome ASC
  LIMIT 10;
END;
$$;

-- 2. Novas colunas de identidade visual e blocos modulares configuráveis em public.gremios
ALTER TABLE public.gremios
  ADD COLUMN IF NOT EXISTS tema_cor TEXT NOT NULL DEFAULT 'rubi',
  ADD COLUMN IF NOT EXISTS capa_url TEXT,
  ADD COLUMN IF NOT EXISTS capa_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS mostrar_pilares BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS pilares JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS mostrar_diretoria BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS mostrar_ouvidoria BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ouvidoria_titulo TEXT,
  ADD COLUMN IF NOT EXISTS ouvidoria_descricao TEXT,
  ADD COLUMN IF NOT EXISTS ouvidoria_url TEXT;
