-- =============================================================================
-- Migration: Virada de Ciclo / Ano Letivo por Turma (Fatia A1)
-- Descrição:
--   1. Adiciona colunas retrocompatíveis em `turmas`, `usuarios` e `eventos`.
--   2. Cria tabelas mínimas `turma_ciclo_auditoria` e `turma_reportes_ciclo` com RLS estrito.
--   3. Atualiza `sair_da_turma()` e `entrar_turma_por_codigo()` para respeitar turmas arquivadas
--      e versão de subgrupo.
--   4. Cria RPCs transacionais: `executar_virada_ciclo_turma`,
--      `atualizar_status_ciclo_turma`, `restaurar_eventos_arquivados` e
--      `reconfirmar_subgrupo_ciclo`.
-- =============================================================================

-- =============================================================================
-- 1. ALTERAÇÕES RETROCOMPATÍVEIS DE SCHEMA
-- =============================================================================

ALTER TABLE public.turmas
    ADD COLUMN IF NOT EXISTS ciclo_letivo TEXT NOT NULL DEFAULT '2026',
    ADD COLUMN IF NOT EXISTS status_ciclo TEXT NOT NULL DEFAULT 'ativa',
    ADD COLUMN IF NOT EXISTS lideranca_provisoria BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS virada_em TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS subgrupo_ciclo_versao INT NOT NULL DEFAULT 1;

ALTER TABLE public.turmas
    DROP CONSTRAINT IF EXISTS chk_turmas_status_ciclo;
ALTER TABLE public.turmas
    ADD CONSTRAINT chk_turmas_status_ciclo
    CHECK (status_ciclo IN ('ativa', 'aguardando_virada', 'arquivada'));

ALTER TABLE public.turmas
    DROP CONSTRAINT IF EXISTS chk_turmas_subgrupo_ciclo_versao;
ALTER TABLE public.turmas
    ADD CONSTRAINT chk_turmas_subgrupo_ciclo_versao
    CHECK (subgrupo_ciclo_versao >= 1);

ALTER TABLE public.usuarios
    ADD COLUMN IF NOT EXISTS subgrupo_confirmado_versao INT NOT NULL DEFAULT 1;

ALTER TABLE public.usuarios
    DROP CONSTRAINT IF EXISTS chk_usuarios_subgrupo_confirmado_versao;
ALTER TABLE public.usuarios
    ADD CONSTRAINT chk_usuarios_subgrupo_confirmado_versao
    CHECK (subgrupo_confirmado_versao >= 0);

ALTER TABLE public.eventos
    ADD COLUMN IF NOT EXISTS arquivado_em TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS idx_eventos_turma_data_ativos
    ON public.eventos (turma_id, data_hora_limite)
    WHERE arquivado_em IS NULL;

CREATE INDEX IF NOT EXISTS idx_eventos_turma_arquivado_em
    ON public.eventos (turma_id, arquivado_em)
    WHERE arquivado_em IS NOT NULL;


-- =============================================================================
-- 2. TABELA DE AUDITORIA DE CICLO (turma_ciclo_auditoria)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.turma_ciclo_auditoria (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    turma_id UUID NOT NULL REFERENCES public.turmas(id) ON DELETE CASCADE,
    ator_id UUID NULL REFERENCES public.usuarios(id) ON DELETE SET NULL,
    acao TEXT NOT NULL CHECK (
        acao IN ('VIRADA_CICLO', 'STATUS_ALTERADO', 'LIDERANCA_TRANSFERIDA', 'EVENTOS_RESTAURADOS')
    ),
    resumo JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_turma_ciclo_auditoria_turma_created
    ON public.turma_ciclo_auditoria (turma_id, created_at DESC);

ALTER TABLE public.turma_ciclo_auditoria ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin ou líder atual visualiza auditoria da turma" ON public.turma_ciclo_auditoria;
CREATE POLICY "Admin ou líder atual visualiza auditoria da turma"
    ON public.turma_ciclo_auditoria
    FOR SELECT
    TO authenticated
    USING (
        public.is_admin()
        OR EXISTS (
            SELECT 1
            FROM public.usuarios u
            WHERE u.id = (SELECT auth.uid())
              AND u.turma_id = turma_ciclo_auditoria.turma_id
              AND u.role = 'LIDER'
        )
    );

REVOKE ALL ON public.turma_ciclo_auditoria FROM anon;
GRANT SELECT ON public.turma_ciclo_auditoria TO authenticated;


-- =============================================================================
-- 3. TABELA DE REPORTES / CONTESTAÇÃO DE CICLO (turma_reportes_ciclo)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.turma_reportes_ciclo (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    turma_id UUID NOT NULL REFERENCES public.turmas(id) ON DELETE CASCADE,
    autor_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
    motivo TEXT NOT NULL CHECK (char_length(trim(motivo)) >= 10 AND char_length(motivo) <= 500),
    detalhes TEXT NULL CHECK (detalhes IS NULL OR char_length(detalhes) <= 1000),
    status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'resolvido')),
    resolvido_por UUID NULL REFERENCES public.usuarios(id) ON DELETE SET NULL,
    resolvido_em TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_turma_reportes_ciclo_pendente_autor
    ON public.turma_reportes_ciclo (turma_id, autor_id)
    WHERE status = 'pendente';

CREATE INDEX IF NOT EXISTS idx_turma_reportes_ciclo_status_created
    ON public.turma_reportes_ciclo (status, created_at DESC);

ALTER TABLE public.turma_reportes_ciclo ENABLE ROW LEVEL SECURITY;

-- Líder da turma NÃO pode visualizar reportes de outros alunos contra a própria sala
DROP POLICY IF EXISTS "Admin vê todos os reportes e autor vê os próprios" ON public.turma_reportes_ciclo;
CREATE POLICY "Admin vê todos os reportes e autor vê os próprios"
    ON public.turma_reportes_ciclo
    FOR SELECT
    TO authenticated
    USING (
        public.is_admin()
        OR (SELECT auth.uid()) = autor_id
    );

DROP POLICY IF EXISTS "Aluno da turma pode criar reporte próprio" ON public.turma_reportes_ciclo;
CREATE POLICY "Aluno da turma pode criar reporte próprio"
    ON public.turma_reportes_ciclo
    FOR INSERT
    TO authenticated
    WITH CHECK (
        (SELECT auth.uid()) = autor_id
        AND EXISTS (
            SELECT 1
            FROM public.usuarios u
            WHERE u.id = (SELECT auth.uid())
              AND u.turma_id = turma_reportes_ciclo.turma_id
        )
    );

DROP POLICY IF EXISTS "Apenas Admin resolve reportes de ciclo" ON public.turma_reportes_ciclo;
CREATE POLICY "Apenas Admin resolve reportes de ciclo"
    ON public.turma_reportes_ciclo
    FOR UPDATE
    TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

REVOKE ALL ON public.turma_reportes_ciclo FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.turma_reportes_ciclo TO authenticated;


-- =============================================================================
-- 4. ATUALIZAÇÃO DE sair_da_turma() (preserva turmas arquivadas)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.sair_da_turma()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_usuario_id UUID;
    v_usuario_role user_role;
    v_turma_id UUID;
    v_status_ciclo TEXT;
    v_total_membros INT;
    v_qtd_lideres INT;
BEGIN
    v_usuario_id := auth.uid();
    IF v_usuario_id IS NULL THEN
        RAISE EXCEPTION 'AUTH_UNAUTHORIZED: Usuário não autenticado.' USING ERRCODE = '42501';
    END IF;

    SELECT role, turma_id
    INTO v_usuario_role, v_turma_id
    FROM public.usuarios
    WHERE id = v_usuario_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'USER_NOT_FOUND: Usuário não encontrado.' USING ERRCODE = 'P0002';
    END IF;

    IF v_turma_id IS NULL THEN
        RAISE EXCEPTION 'USER_ALREADY_WITHOUT_CLASS: Você já não pertence a nenhuma turma.' USING ERRCODE = '22000';
    END IF;

    SELECT status_ciclo
    INTO v_status_ciclo
    FROM public.turmas
    WHERE id = v_turma_id
    FOR UPDATE;

    SELECT COUNT(*)
    INTO v_total_membros
    FROM public.usuarios
    WHERE turma_id = v_turma_id;

    -- Regra anti-orfandade aplica-se apenas enquanto a turma NÃO estiver arquivada
    IF COALESCE(v_status_ciclo, 'ativa') <> 'arquivada' AND v_total_membros > 1 THEN
        IF v_usuario_role IN ('LIDER', 'ADMIN') THEN
            SELECT COUNT(*)
            INTO v_qtd_lideres
            FROM public.usuarios
            WHERE turma_id = v_turma_id AND role IN ('LIDER', 'ADMIN');

            IF v_qtd_lideres <= 1 THEN
                RAISE EXCEPTION 'LAST_LEADER_CANNOT_LEAVE: Você é o único líder da turma. Promova outro membro a líder antes de sair da turma.'
                    USING ERRCODE = '23514';
            END IF;
        END IF;
    END IF;

    -- Desvincula o usuário preservando ADMIN e sem apagar push_subscriptions
    UPDATE public.usuarios
    SET turma_id = NULL,
        data_entrada_turma = NULL,
        role = CASE WHEN role = 'ADMIN' THEN 'ADMIN'::user_role ELSE 'ALUNO'::user_role END
    WHERE id = v_usuario_id;

    -- Nunca autodestrói turma arquivada
    IF v_total_membros <= 1 AND COALESCE(v_status_ciclo, 'ativa') <> 'arquivada' THEN
        DELETE FROM public.turmas WHERE id = v_turma_id;
    END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.sair_da_turma() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sair_da_turma() TO authenticated;


-- =============================================================================
-- 5. ATUALIZAÇÃO DE entrar_turma_por_codigo() (bloqueia arquivadas + reseta versão)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.entrar_turma_por_codigo(
    p_codigo_convite VARCHAR
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_usuario_id UUID;
    v_codigo_limpo VARCHAR(6);
    v_turma_id UUID;
    v_nome_oficial VARCHAR(255);
    v_status_ciclo TEXT;
    v_turma_atual_id UUID;
BEGIN
    v_usuario_id := auth.uid();
    IF v_usuario_id IS NULL THEN
        RAISE EXCEPTION 'AUTH_UNAUTHORIZED: Usuário não autenticado.'
            USING ERRCODE = '42501';
    END IF;

    v_codigo_limpo := UPPER(TRIM(p_codigo_convite));
    IF v_codigo_limpo IS NULL OR LENGTH(v_codigo_limpo) <> 6 THEN
        RAISE EXCEPTION 'INVALID_CODE_FORMAT: O código de convite deve possuir exatamente 6 caracteres.'
            USING ERRCODE = '22000';
    END IF;

    SELECT id, nome_oficial, status_ciclo
    INTO v_turma_id, v_nome_oficial, v_status_ciclo
    FROM public.turmas
    WHERE UPPER(codigo_convite) = v_codigo_limpo;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'TURMA_NOT_FOUND: Código de convite inválido ou turma inexistente.'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_status_ciclo = 'arquivada' THEN
        RAISE EXCEPTION 'CLASS_ARCHIVED: Esta turma foi encerrada/arquivada e não aceita novos membros.'
            USING ERRCODE = '23514';
    END IF;

    SELECT turma_id
    INTO v_turma_atual_id
    FROM public.usuarios
    WHERE id = v_usuario_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'USER_NOT_FOUND: Perfil do usuário não encontrado na base.'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_turma_atual_id IS NOT NULL THEN
        IF v_turma_atual_id = v_turma_id THEN
            RAISE EXCEPTION 'ALREADY_IN_THIS_TURMA: Você já faz parte desta turma.'
                USING ERRCODE = '23505';
        ELSE
            RAISE EXCEPTION 'ALREADY_IN_ANOTHER_TURMA: Você já está vinculado a outra turma. Saia da turma atual antes de entrar em uma nova.'
                USING ERRCODE = '23505';
        END IF;
    END IF;

    -- Ao entrar em uma turma nova, exige confirmação do subgrupo da sala (versão 0 < >=1)
    UPDATE public.usuarios
    SET turma_id = v_turma_id,
        data_entrada_turma = NOW(),
        subgrupo_confirmado_versao = 0
    WHERE id = v_usuario_id;

    DELETE FROM public.pedidos_turma
    WHERE usuario_id = v_usuario_id
      AND status = 'pendente';

    RETURN jsonb_build_object(
        'turma_id', v_turma_id,
        'nome_oficial', v_nome_oficial
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.entrar_turma_por_codigo(VARCHAR) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.entrar_turma_por_codigo(VARCHAR) TO authenticated;


-- =============================================================================
-- 6. RPC: executar_virada_ciclo_turma (Transacional, Não Destrutiva)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.executar_virada_ciclo_turma(
    p_turma_id UUID,
    p_nome_oficial VARCHAR,
    p_ciclo_letivo TEXT,
    p_turno turno_type,
    p_local_sala VARCHAR DEFAULT NULL,
    p_data_corte_arquivamento TIMESTAMPTZ DEFAULT NULL,
    p_remover_link_ids UUID[] DEFAULT NULL,
    p_pedir_reconfirmacao_subgrupo BOOLEAN DEFAULT false,
    p_gerar_novo_codigo BOOLEAN DEFAULT false,
    p_modo_lideranca TEXT DEFAULT 'continuar',
    p_novo_lider_id UUID DEFAULT NULL,
    p_lider_anterior_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_chamador_id UUID;
    v_chamador_role user_role;
    v_chamador_turma_id UUID;
    v_is_admin BOOLEAN;
    v_turma_status TEXT;
    v_codigo_atual VARCHAR(6);
    v_novo_codigo VARCHAR(6);
    v_agora TIMESTAMPTZ := NOW();
    v_eventos_arquivados INT := 0;
    v_links_removidos INT := 0;
    v_notificacoes_enviadas INT := 0;
    v_novo_lider_role user_role;
    v_novo_lider_turma_id UUID;
    v_alvo_rebaixar_id UUID;
    v_alvo_rebaixar_role user_role;
    v_chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v_tentativas INT := 0;
    v_candidato VARCHAR(6);
    v_i INT;
BEGIN
    v_chamador_id := auth.uid();
    IF v_chamador_id IS NULL THEN
        RAISE EXCEPTION 'AUTH_UNAUTHORIZED: Usuário não autenticado.' USING ERRCODE = '42501';
    END IF;

    v_is_admin := public.is_admin();

    IF NOT v_is_admin THEN
        SELECT role, turma_id
        INTO v_chamador_role, v_chamador_turma_id
        FROM public.usuarios
        WHERE id = v_chamador_id;

        IF v_chamador_role <> 'LIDER' OR v_chamador_turma_id <> p_turma_id THEN
            RAISE EXCEPTION 'FORBIDDEN: Apenas o líder da turma ou o administrador geral pode executar a virada de ciclo.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    IF p_modo_lideranca NOT IN ('continuar', 'provisoria', 'transferir') THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Modo de liderança inválido.' USING ERRCODE = '22023';
    END IF;

    SELECT status_ciclo, codigo_convite
    INTO v_turma_status, v_codigo_atual
    FROM public.turmas
    WHERE id = p_turma_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'TURMA_NOT_FOUND: Turma não encontrada.' USING ERRCODE = 'P0002';
    END IF;

    IF v_turma_status = 'arquivada' THEN
        RAISE EXCEPTION 'CLASS_ARCHIVED: Turmas arquivadas não podem passar por virada de ciclo.'
            USING ERRCODE = '23514';
    END IF;

    v_novo_codigo := v_codigo_atual;
    IF p_gerar_novo_codigo THEN
        LOOP
            v_tentativas := v_tentativas + 1;
            v_candidato := '';
            FOR v_i IN 1..6 LOOP
                v_candidato := v_candidato || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
            END LOOP;

            IF NOT EXISTS (SELECT 1 FROM public.turmas WHERE UPPER(codigo_convite) = v_candidato) THEN
                v_novo_codigo := v_candidato;
                EXIT;
            END IF;

            IF v_tentativas >= 20 THEN
                RAISE EXCEPTION 'CODE_GENERATION_FAILED: Não foi possível gerar um código de convite único.'
                    USING ERRCODE = '23505';
            END IF;
        END LOOP;
    END IF;

    -- Atualiza identidade e metadados do novo ciclo
    UPDATE public.turmas
    SET nome_oficial = TRIM(p_nome_oficial),
        ciclo_letivo = TRIM(p_ciclo_letivo),
        turno = p_turno,
        local_sala = CASE WHEN p_local_sala IS NOT NULL AND TRIM(p_local_sala) <> '' THEN TRIM(p_local_sala) ELSE NULL END,
        status_ciclo = 'ativa',
        lideranca_provisoria = (p_modo_lideranca = 'provisoria'),
        virada_em = v_agora,
        codigo_convite = v_novo_codigo,
        subgrupo_ciclo_versao = CASE
            WHEN p_pedir_reconfirmacao_subgrupo THEN subgrupo_ciclo_versao + 1
            ELSE subgrupo_ciclo_versao
        END
    WHERE id = p_turma_id;

    -- Soft-archive de eventos usando a data agendada (data_hora_limite), NUNCA created_at
    IF p_data_corte_arquivamento IS NOT NULL THEN
        UPDATE public.eventos
        SET arquivado_em = v_agora
        WHERE turma_id = p_turma_id
          AND arquivado_em IS NULL
          AND data_hora_limite < p_data_corte_arquivamento;

        GET DIAGNOSTICS v_eventos_arquivados = ROW_COUNT;
    END IF;

    -- Remoção opcional de links úteis validando estritamente turma_id
    IF p_remover_link_ids IS NOT NULL AND COALESCE(array_length(p_remover_link_ids, 1), 0) > 0 THEN
        DELETE FROM public.links_uteis
        WHERE id = ANY(p_remover_link_ids)
          AND turma_id = p_turma_id;

        GET DIAGNOSTICS v_links_removidos = ROW_COUNT;
    END IF;

    -- Transferência de liderança preservando ADMIN e evitando orfandade
    IF p_modo_lideranca = 'transferir' THEN
        IF p_novo_lider_id IS NULL THEN
            RAISE EXCEPTION 'VALIDATION_ERROR: Selecione o membro que assumirá a liderança.'
                USING ERRCODE = '22023';
        END IF;

        SELECT role, turma_id
        INTO v_novo_lider_role, v_novo_lider_turma_id
        FROM public.usuarios
        WHERE id = p_novo_lider_id
        FOR UPDATE;

        IF NOT FOUND OR v_novo_lider_turma_id <> p_turma_id THEN
            RAISE EXCEPTION 'INVALID_NEW_LEADER: O novo líder precisa ser membro ativo desta turma.'
                USING ERRCODE = '22023';
        END IF;

        -- Promove o sucessor antes de eventual rebaixamento (preserva ADMIN)
        UPDATE public.usuarios
        SET role = CASE WHEN role = 'ADMIN' THEN 'ADMIN'::user_role ELSE 'LIDER'::user_role END
        WHERE id = p_novo_lider_id;

        -- Determina quem rebaixar (Admin Geral pode informar p_lider_anterior_id; Líder transfere de si próprio)
        v_alvo_rebaixar_id := COALESCE(
            p_lider_anterior_id,
            CASE WHEN NOT v_is_admin THEN v_chamador_id ELSE NULL END
        );

        IF v_alvo_rebaixar_id IS NOT NULL AND v_alvo_rebaixar_id <> p_novo_lider_id THEN
            SELECT role
            INTO v_alvo_rebaixar_role
            FROM public.usuarios
            WHERE id = v_alvo_rebaixar_id AND turma_id = p_turma_id
            FOR UPDATE;

            IF FOUND AND v_alvo_rebaixar_role = 'LIDER' THEN
                UPDATE public.usuarios
                SET role = 'ALUNO'::user_role
                WHERE id = v_alvo_rebaixar_id;
            END IF;
        END IF;
    END IF;

    -- Auditoria
    INSERT INTO public.turma_ciclo_auditoria (turma_id, ator_id, acao, resumo)
    VALUES (
        p_turma_id,
        v_chamador_id,
        'VIRADA_CICLO',
        jsonb_build_object(
            'nomeOficial', TRIM(p_nome_oficial),
            'cicloLetivo', TRIM(p_ciclo_letivo),
            'modoLideranca', p_modo_lideranca,
            'eventosArquivados', v_eventos_arquivados,
            'linksRemovidos', v_links_removidos,
            'reconfirmacaoSubgrupo', p_pedir_reconfirmacao_subgrupo,
            'novoCodigoGerado', p_gerar_novo_codigo
        )
    );

    -- Notificação in-app para todos os membros da turma (reutilizando tipo 'SISTEMA')
    INSERT INTO public.notificacoes_usuario (user_id, tipo, titulo, mensagem, url_destino)
    SELECT
        u.id,
        'SISTEMA',
        'Turma atualizada para o ciclo ' || TRIM(p_ciclo_letivo),
        'A turma foi atualizada para ' || TRIM(p_nome_oficial) || '. Confira o calendário e seu subgrupo.',
        '/app/dashboard'
    FROM public.usuarios u
    WHERE u.turma_id = p_turma_id;

    GET DIAGNOSTICS v_notificacoes_enviadas = ROW_COUNT;

    RETURN jsonb_build_object(
        'turmaId', p_turma_id,
        'nomeOficial', TRIM(p_nome_oficial),
        'cicloLetivo', TRIM(p_ciclo_letivo),
        'codigoConvite', v_novo_codigo,
        'eventosArquivados', v_eventos_arquivados,
        'arquivadoEm', CASE WHEN v_eventos_arquivados > 0 THEN v_agora ELSE NULL END,
        'linksRemovidos', v_links_removidos,
        'notificacoesEnviadas', v_notificacoes_enviadas
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.executar_virada_ciclo_turma(
    UUID, VARCHAR, TEXT, turno_type, VARCHAR, TIMESTAMPTZ, UUID[], BOOLEAN, BOOLEAN, TEXT, UUID, UUID
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.executar_virada_ciclo_turma(
    UUID, VARCHAR, TEXT, turno_type, VARCHAR, TIMESTAMPTZ, UUID[], BOOLEAN, BOOLEAN, TEXT, UUID, UUID
) TO authenticated;


-- =============================================================================
-- 7. RPC: atualizar_status_ciclo_turma (Pausar, Retomar ou Arquivar)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.atualizar_status_ciclo_turma(
    p_turma_id UUID,
    p_status_ciclo TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_chamador_id UUID;
    v_chamador_role user_role;
    v_chamador_turma_id UUID;
    v_is_admin BOOLEAN;
    v_nome_oficial VARCHAR(255);
    v_status_anterior TEXT;
    v_titulo TEXT;
    v_mensagem TEXT;
BEGIN
    v_chamador_id := auth.uid();
    IF v_chamador_id IS NULL THEN
        RAISE EXCEPTION 'AUTH_UNAUTHORIZED: Usuário não autenticado.' USING ERRCODE = '42501';
    END IF;

    IF p_status_ciclo NOT IN ('ativa', 'aguardando_virada', 'arquivada') THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Status de ciclo inválido.' USING ERRCODE = '22023';
    END IF;

    v_is_admin := public.is_admin();

    IF NOT v_is_admin THEN
        SELECT role, turma_id
        INTO v_chamador_role, v_chamador_turma_id
        FROM public.usuarios
        WHERE id = v_chamador_id;

        IF v_chamador_role <> 'LIDER' OR v_chamador_turma_id <> p_turma_id THEN
            RAISE EXCEPTION 'FORBIDDEN: Apenas o líder da turma ou o administrador geral pode alterar o status do ciclo.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    SELECT nome_oficial, status_ciclo
    INTO v_nome_oficial, v_status_anterior
    FROM public.turmas
    WHERE id = p_turma_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'TURMA_NOT_FOUND: Turma não encontrada.' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.turmas
    SET status_ciclo = p_status_ciclo
    WHERE id = p_turma_id;

    INSERT INTO public.turma_ciclo_auditoria (turma_id, ator_id, acao, resumo)
    VALUES (
        p_turma_id,
        v_chamador_id,
        'STATUS_ALTERADO',
        jsonb_build_object('statusAnterior', v_status_anterior, 'novoStatus', p_status_ciclo)
    );

    IF p_status_ciclo = 'aguardando_virada' THEN
        v_titulo := 'Turma em pausa entre ciclos';
        v_mensagem := 'A turma ' || v_nome_oficial || ' entrou em preparação para o próximo ciclo letivo.';
    ELSIF p_status_ciclo = 'arquivada' THEN
        v_titulo := 'Turma encerrada (somente leitura)';
        v_mensagem := 'O ciclo da turma ' || v_nome_oficial || ' foi encerrado. O histórico permanece disponível para consulta.';
    ELSE
        v_titulo := 'Ciclo da turma retomado';
        v_mensagem := 'A turma ' || v_nome_oficial || ' voltou ao modo ativo.';
    END IF;

    INSERT INTO public.notificacoes_usuario (user_id, tipo, titulo, mensagem, url_destino)
    SELECT
        u.id,
        'SISTEMA',
        v_titulo,
        v_mensagem,
        '/app/dashboard'
    FROM public.usuarios u
    WHERE u.turma_id = p_turma_id;

    RETURN jsonb_build_object(
        'turmaId', p_turma_id,
        'statusCiclo', p_status_ciclo
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.atualizar_status_ciclo_turma(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.atualizar_status_ciclo_turma(UUID, TEXT) TO authenticated;


-- =============================================================================
-- 8. RPC: restaurar_eventos_arquivados (Por lote ou IDs específicos)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.restaurar_eventos_arquivados(
    p_turma_id UUID,
    p_arquivado_em TIMESTAMPTZ DEFAULT NULL,
    p_evento_ids UUID[] DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_chamador_id UUID;
    v_chamador_role user_role;
    v_chamador_turma_id UUID;
    v_restaurados INT := 0;
BEGIN
    v_chamador_id := auth.uid();
    IF v_chamador_id IS NULL THEN
        RAISE EXCEPTION 'AUTH_UNAUTHORIZED: Usuário não autenticado.' USING ERRCODE = '42501';
    END IF;

    IF NOT public.is_admin() THEN
        SELECT role, turma_id
        INTO v_chamador_role, v_chamador_turma_id
        FROM public.usuarios
        WHERE id = v_chamador_id;

        IF v_chamador_role <> 'LIDER' OR v_chamador_turma_id <> p_turma_id THEN
            RAISE EXCEPTION 'FORBIDDEN: Apenas o líder da turma ou o administrador geral pode restaurar eventos arquivados.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    IF p_arquivado_em IS NULL AND (p_evento_ids IS NULL OR COALESCE(array_length(p_evento_ids, 1), 0) = 0) THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Informe o lote (arquivadoEm) ou os IDs dos eventos a restaurar.'
            USING ERRCODE = '22023';
    END IF;

    UPDATE public.eventos
    SET arquivado_em = NULL
    WHERE turma_id = p_turma_id
      AND arquivado_em IS NOT NULL
      AND (
          (p_arquivado_em IS NOT NULL AND arquivado_em = p_arquivado_em)
          OR (p_evento_ids IS NOT NULL AND id = ANY(p_evento_ids))
      );

    GET DIAGNOSTICS v_restaurados = ROW_COUNT;

    IF v_restaurados > 0 THEN
        INSERT INTO public.turma_ciclo_auditoria (turma_id, ator_id, acao, resumo)
        VALUES (
            p_turma_id,
            v_chamador_id,
            'EVENTOS_RESTAURADOS',
            jsonb_build_object('quantidade', v_restaurados, 'loteArquivadoEm', p_arquivado_em)
        );
    END IF;

    RETURN jsonb_build_object(
        'turmaId', p_turma_id,
        'eventosRestaurados', v_restaurados
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.restaurar_eventos_arquivados(UUID, TIMESTAMPTZ, UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restaurar_eventos_arquivados(UUID, TIMESTAMPTZ, UUID[]) TO authenticated;


-- =============================================================================
-- 9. RPC: reconfirmar_subgrupo_ciclo (Aluno confirma A/B/Geral no ciclo atual)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.reconfirmar_subgrupo_ciclo(
    p_subgrupo VARCHAR
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_usuario_id UUID;
    v_turma_id UUID;
    v_versao INT;
BEGIN
    v_usuario_id := auth.uid();
    IF v_usuario_id IS NULL THEN
        RAISE EXCEPTION 'AUTH_UNAUTHORIZED: Usuário não autenticado.' USING ERRCODE = '42501';
    END IF;

    IF p_subgrupo NOT IN ('GERAL', 'TURMA_A', 'TURMA_B') THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: Subgrupo inválido.' USING ERRCODE = '22023';
    END IF;

    SELECT turma_id
    INTO v_turma_id
    FROM public.usuarios
    WHERE id = v_usuario_id
    FOR UPDATE;

    IF NOT FOUND OR v_turma_id IS NULL THEN
        RAISE EXCEPTION 'USER_WITHOUT_CLASS: Você precisa estar vinculado a uma turma para confirmar o subgrupo.'
            USING ERRCODE = '22023';
    END IF;

    SELECT subgrupo_ciclo_versao
    INTO v_versao
    FROM public.turmas
    WHERE id = v_turma_id;

    UPDATE public.usuarios
    SET subgrupo_turma = p_subgrupo,
        subgrupo_confirmado_versao = COALESCE(v_versao, 1)
    WHERE id = v_usuario_id;

    RETURN jsonb_build_object(
        'subgrupoTurma', p_subgrupo,
        'subgrupoConfirmadoVersao', COALESCE(v_versao, 1)
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reconfirmar_subgrupo_ciclo(VARCHAR) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reconfirmar_subgrupo_ciclo(VARCHAR) TO authenticated;
