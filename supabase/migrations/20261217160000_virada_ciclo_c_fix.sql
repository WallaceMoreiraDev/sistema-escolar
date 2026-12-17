-- =============================================================================
-- Migration: Virada de Ciclo — Ajustes C-fix
-- Descrição:
--   1. Adiciona `resposta_admin` em `turma_reportes_ciclo`.
--   2. Atualiza `executar_virada_ciclo_turma` (drop da assinatura anterior +
--      `p_ano` e `p_curso` + `url_destino` para `/app/painel-turma` ao novo líder
--      e `/app/minha-turma` aos demais membros).
--   3. Atualiza `atualizar_status_ciclo_turma` para usar `url_destino = '/app/minha-turma'`.
--   4. Cria RPC atômica `resolver_reporte_ciclo` (SECURITY DEFINER) que resolve o
--      reporte, grava a resposta opcional e envia notificação Inbox ao autor.
-- =============================================================================

-- =============================================================================
-- 1. COLUNA DE RESPOSTA DO ADMIN EM turma_reportes_ciclo
-- =============================================================================

ALTER TABLE public.turma_reportes_ciclo
    ADD COLUMN IF NOT EXISTS resposta_admin TEXT NULL;

ALTER TABLE public.turma_reportes_ciclo
    DROP CONSTRAINT IF EXISTS chk_turma_reportes_ciclo_resposta_admin;

ALTER TABLE public.turma_reportes_ciclo
    ADD CONSTRAINT chk_turma_reportes_ciclo_resposta_admin
    CHECK (resposta_admin IS NULL OR char_length(resposta_admin) <= 1000);


-- =============================================================================
-- 2. ATUALIZAÇÃO DE executar_virada_ciclo_turma (SEM OVERLOAD)
-- =============================================================================

DROP FUNCTION IF EXISTS public.executar_virada_ciclo_turma(
    UUID, VARCHAR, TEXT, turno_type, VARCHAR, TIMESTAMPTZ, UUID[], BOOLEAN, BOOLEAN, TEXT, UUID, UUID
);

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
    p_lider_anterior_id UUID DEFAULT NULL,
    p_ano ano_type DEFAULT NULL,
    p_curso VARCHAR DEFAULT NULL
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

    -- Atualiza identidade e metadados do novo ciclo (preserva ano/curso quando não informados)
    UPDATE public.turmas
    SET nome_oficial = TRIM(p_nome_oficial),
        ano = COALESCE(p_ano, ano),
        curso = COALESCE(NULLIF(TRIM(p_curso), ''), curso),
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

    -- Notificação in-app para todos os membros da turma (novo líder -> /app/painel-turma; demais -> /app/minha-turma)
    INSERT INTO public.notificacoes_usuario (user_id, tipo, titulo, mensagem, url_destino)
    SELECT
        u.id,
        'SISTEMA',
        CASE
            WHEN p_modo_lideranca = 'transferir' AND p_novo_lider_id IS NOT NULL AND u.id = p_novo_lider_id
                THEN 'Você assumiu a liderança da turma'
            ELSE 'Turma atualizada para o ciclo ' || TRIM(p_ciclo_letivo)
        END,
        CASE
            WHEN p_modo_lideranca = 'transferir' AND p_novo_lider_id IS NOT NULL AND u.id = p_novo_lider_id
                THEN 'Você agora é líder de ' || TRIM(p_nome_oficial) || '. Acesse o Painel Turma para gerenciar eventos e membros.'
            ELSE 'A turma foi atualizada para ' || TRIM(p_nome_oficial) || '. Confira o calendário e seu subgrupo.'
        END,
        CASE
            WHEN p_modo_lideranca = 'transferir' AND p_novo_lider_id IS NOT NULL AND u.id = p_novo_lider_id
                THEN '/app/painel-turma'
            ELSE '/app/minha-turma'
        END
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

REVOKE ALL ON FUNCTION public.executar_virada_ciclo_turma(
    UUID, VARCHAR, TEXT, turno_type, VARCHAR, TIMESTAMPTZ, UUID[], BOOLEAN, BOOLEAN, TEXT, UUID, UUID, ano_type, VARCHAR
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.executar_virada_ciclo_turma(
    UUID, VARCHAR, TEXT, turno_type, VARCHAR, TIMESTAMPTZ, UUID[], BOOLEAN, BOOLEAN, TEXT, UUID, UUID, ano_type, VARCHAR
) TO authenticated;


-- =============================================================================
-- 3. ATUALIZAÇÃO DE atualizar_status_ciclo_turma (url_destino = /app/minha-turma)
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
        '/app/minha-turma'
    FROM public.usuarios u
    WHERE u.turma_id = p_turma_id;

    RETURN jsonb_build_object(
        'turmaId', p_turma_id,
        'statusCiclo', p_status_ciclo
    );
END;
$$;

REVOKE ALL ON FUNCTION public.atualizar_status_ciclo_turma(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.atualizar_status_ciclo_turma(UUID, TEXT) TO authenticated;


-- =============================================================================
-- 4. RPC ATÔMICA: resolver_reporte_ciclo (ADMIN + Resposta + Inbox)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.resolver_reporte_ciclo(
    p_reporte_id UUID,
    p_resposta_admin TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id UUID;
    v_resposta TEXT;
    v_turma_id UUID;
    v_autor_id UUID;
    v_status TEXT;
    v_agora TIMESTAMPTZ := NOW();
    v_msg_resumo TEXT;
BEGIN
    v_admin_id := auth.uid();
    IF v_admin_id IS NULL THEN
        RAISE EXCEPTION 'AUTH_UNAUTHORIZED: Usuário não autenticado.' USING ERRCODE = '42501';
    END IF;

    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'FORBIDDEN: Apenas o administrador geral pode resolver reportes de ciclo.'
            USING ERRCODE = '42501';
    END IF;

    v_resposta := NULLIF(TRIM(COALESCE(p_resposta_admin, '')), '');
    IF v_resposta IS NOT NULL AND char_length(v_resposta) > 1000 THEN
        RAISE EXCEPTION 'VALIDATION_ERROR: A resposta da administração deve ter no máximo 1000 caracteres.'
            USING ERRCODE = '22023';
    END IF;

    SELECT turma_id, autor_id, status
    INTO v_turma_id, v_autor_id, v_status
    FROM public.turma_reportes_ciclo
    WHERE id = p_reporte_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'REPORT_NOT_FOUND: Reporte não encontrado.' USING ERRCODE = 'P0002';
    END IF;

    IF v_status <> 'pendente' THEN
        RAISE EXCEPTION 'REPORT_ALREADY_RESOLVED: Este reporte já foi resolvido anteriormente.'
            USING ERRCODE = '23514';
    END IF;

    UPDATE public.turma_reportes_ciclo
    SET status = 'resolvido',
        resposta_admin = v_resposta,
        resolvido_por = v_admin_id,
        resolvido_em = v_agora
    WHERE id = p_reporte_id;

    IF v_resposta IS NOT NULL THEN
        IF char_length(v_resposta) > 140 THEN
            v_msg_resumo := 'Resposta da Administração: ' || LEFT(v_resposta, 137) || '...';
        ELSE
            v_msg_resumo := 'Resposta da Administração: ' || v_resposta;
        END IF;
    ELSE
        v_msg_resumo := 'Seu reporte sobre a turma foi analisado e marcado como resolvido pela Administração.';
    END IF;

    INSERT INTO public.notificacoes_usuario (user_id, tipo, titulo, mensagem, url_destino)
    VALUES (
        v_autor_id,
        'SISTEMA',
        'Seu reporte sobre a turma foi respondido',
        v_msg_resumo,
        '/app/minha-turma'
    );

    RETURN jsonb_build_object(
        'id', p_reporte_id,
        'turmaId', v_turma_id,
        'autorId', v_autor_id,
        'status', 'resolvido',
        'respostaAdmin', v_resposta,
        'resolvidoPor', v_admin_id,
        'resolvidoEm', v_agora
    );
END;
$$;

REVOKE ALL ON FUNCTION public.resolver_reporte_ciclo(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolver_reporte_ciclo(UUID, TEXT) TO authenticated;
