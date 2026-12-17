import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@shared/types/database.types';
import {
  ArchivedBatchDTO,
  ClassCycleAuditAction,
  ClassCycleAuditDTO,
  ClassCycleReportDTO,
  ClassCycleReportStatus,
  ExecuteClassCyclePayload,
  ExecuteClassCycleResponse,
  MyClassCycleReportsDTO,
  RestoreArchivedEventsPayload,
  RestoreArchivedEventsResponse,
  StatusCicloTurma,
} from '@shared/types';
import { SubgrupoTurma } from '@shared/types/user.types';

export class ClassCycleRepository {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async getArchivePreview(
    turmaId: string,
    dataCorte?: string
  ): Promise<{
    eventosParaArquivar: number;
    eventosMantidos: number;
    lotesArquivados: ArchivedBatchDTO[];
  }> {
    let eventosParaArquivar = 0;
    let eventosMantidos = 0;

    if (dataCorte) {
      const cutoffIso = new Date(dataCorte).toISOString();
      const [toArchiveRes, toKeepRes] = await Promise.all([
        this.supabase
          .from('eventos')
          .select('id', { count: 'exact', head: true })
          .eq('turma_id', turmaId)
          .is('arquivado_em', null)
          .lt('data_hora_limite', cutoffIso),
        this.supabase
          .from('eventos')
          .select('id', { count: 'exact', head: true })
          .eq('turma_id', turmaId)
          .is('arquivado_em', null)
          .gte('data_hora_limite', cutoffIso),
      ]);

      if (toArchiveRes.error) throw toArchiveRes.error;
      if (toKeepRes.error) throw toKeepRes.error;

      eventosParaArquivar = toArchiveRes.count ?? 0;
      eventosMantidos = toKeepRes.count ?? 0;
    } else {
      const activeRes = await this.supabase
        .from('eventos')
        .select('id', { count: 'exact', head: true })
        .eq('turma_id', turmaId)
        .is('arquivado_em', null);

      if (activeRes.error) throw activeRes.error;
      eventosMantidos = activeRes.count ?? 0;
    }

    const { data: archivedRows, error: archivedError } = await this.supabase
      .from('eventos')
      .select('arquivado_em')
      .eq('turma_id', turmaId)
      .not('arquivado_em', 'is', null)
      .order('arquivado_em', { ascending: false })
      .limit(500);

    if (archivedError) throw archivedError;

    const batchesMap = new Map<string, number>();
    for (const row of archivedRows || []) {
      if (!row.arquivado_em) continue;
      batchesMap.set(row.arquivado_em, (batchesMap.get(row.arquivado_em) ?? 0) + 1);
    }

    const lotesArquivados: ArchivedBatchDTO[] = Array.from(batchesMap.entries()).map(
      ([arquivadoEm, quantidade]) => ({
        arquivadoEm,
        quantidade,
      })
    );

    return {
      eventosParaArquivar,
      eventosMantidos,
      lotesArquivados,
    };
  }

  async executeCycleViaRpc(
    turmaId: string,
    payload: ExecuteClassCyclePayload
  ): Promise<ExecuteClassCycleResponse> {
    const { data, error } = await this.supabase.rpc('executar_virada_ciclo_turma', {
      p_turma_id: turmaId,
      p_nome_oficial: payload.nomeOficial,
      p_ano: payload.ano ?? undefined,
      p_curso: payload.curso ?? undefined,
      p_ciclo_letivo: payload.cicloLetivo,
      p_turno: payload.turno,
      p_local_sala: payload.localSala ?? undefined,
      p_data_corte_arquivamento: payload.dataCorteArquivamento ?? undefined,
      p_remover_link_ids:
        payload.removerLinkIds && payload.removerLinkIds.length > 0
          ? payload.removerLinkIds
          : undefined,
      p_pedir_reconfirmacao_subgrupo: Boolean(payload.pedirReconfirmacaoSubgrupo),
      p_gerar_novo_codigo: Boolean(payload.gerarNovoCodigo),
      p_modo_lideranca: payload.modoLideranca,
      p_novo_lider_id: payload.novoLiderId ?? undefined,
      p_lider_anterior_id: payload.liderAnteriorId ?? undefined,
    });

    if (error) throw error;
    return data as unknown as ExecuteClassCycleResponse;
  }

  async updateCycleStatusViaRpc(
    turmaId: string,
    statusCiclo: StatusCicloTurma
  ): Promise<{ turmaId: string; statusCiclo: StatusCicloTurma }> {
    const { data, error } = await this.supabase.rpc('atualizar_status_ciclo_turma', {
      p_turma_id: turmaId,
      p_status_ciclo: statusCiclo,
    });

    if (error) throw error;
    return data as unknown as { turmaId: string; statusCiclo: StatusCicloTurma };
  }

  async restoreArchivedEventsViaRpc(
    turmaId: string,
    payload: RestoreArchivedEventsPayload
  ): Promise<RestoreArchivedEventsResponse> {
    const { data, error } = await this.supabase.rpc('restaurar_eventos_arquivados', {
      p_turma_id: turmaId,
      p_arquivado_em: payload.arquivadoEm ?? undefined,
      p_evento_ids:
        payload.eventoIds && payload.eventoIds.length > 0 ? payload.eventoIds : undefined,
    });

    if (error) throw error;
    return data as unknown as RestoreArchivedEventsResponse;
  }

  async reconfirmSubgroupViaRpc(
    subgrupo: SubgrupoTurma
  ): Promise<{ subgrupoTurma: SubgrupoTurma; subgrupoConfirmadoVersao: number }> {
    const { data, error } = await this.supabase.rpc('reconfirmar_subgrupo_ciclo', {
      p_subgrupo: subgrupo,
    });

    if (error) throw error;
    return data as unknown as { subgrupoTurma: SubgrupoTurma; subgrupoConfirmadoVersao: number };
  }

  async listAuditLogs(
    turmaId: string,
    page: number,
    limit: number
  ): Promise<{ logs: ClassCycleAuditDTO[]; total: number }> {
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const { data, count, error } = await this.supabase
      .from('turma_ciclo_auditoria')
      .select(
        `
        id,
        turma_id,
        ator_id,
        acao,
        resumo,
        created_at,
        usuarios ( nome )
      `,
        { count: 'exact' }
      )
      .eq('turma_id', turmaId)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) throw error;

    const logs: ClassCycleAuditDTO[] = (data || []).map((row) => {
      const userObj = Array.isArray(row.usuarios) ? row.usuarios[0] : row.usuarios;
      return {
        id: row.id,
        turmaId: row.turma_id,
        atorId: row.ator_id,
        atorNome: userObj?.nome ?? null,
        acao: row.acao as ClassCycleAuditAction,
        resumo: (row.resumo as Record<string, unknown>) ?? {},
        createdAt: row.created_at,
      };
    });

    return { logs, total: count ?? 0 };
  }

  private mapReportRow(row: {
    id: string;
    turma_id: string;
    autor_id: string;
    motivo: string;
    detalhes: string | null;
    status: string;
    resposta_admin: string | null;
    resolvido_por: string | null;
    resolvido_em: string | null;
    created_at: string;
  }): ClassCycleReportDTO {
    return {
      id: row.id,
      turmaId: row.turma_id,
      autorId: row.autor_id,
      motivo: row.motivo,
      detalhes: row.detalhes,
      status: row.status as ClassCycleReportStatus,
      respostaAdmin: row.resposta_admin,
      resolvidoPor: row.resolvido_por,
      resolvidoEm: row.resolvido_em,
      createdAt: row.created_at,
    };
  }

  async findMyReports(turmaId: string, userId: string): Promise<MyClassCycleReportsDTO> {
    const selectFields =
      'id, turma_id, autor_id, motivo, detalhes, status, resposta_admin, resolvido_por, resolvido_em, created_at';

    const [pendingRes, resolvedRes] = await Promise.all([
      this.supabase
        .from('turma_reportes_ciclo')
        .select(selectFields)
        .eq('turma_id', turmaId)
        .eq('autor_id', userId)
        .eq('status', 'pendente')
        .maybeSingle(),
      this.supabase
        .from('turma_reportes_ciclo')
        .select(selectFields)
        .eq('turma_id', turmaId)
        .eq('autor_id', userId)
        .eq('status', 'resolvido')
        .order('resolvido_em', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (pendingRes.error) throw pendingRes.error;
    if (resolvedRes.error) throw resolvedRes.error;

    return {
      pendente: pendingRes.data ? this.mapReportRow(pendingRes.data) : null,
      ultimoResolvido: resolvedRes.data ? this.mapReportRow(resolvedRes.data) : null,
    };
  }

  async createReport(
    turmaId: string,
    userId: string,
    motivo: string,
    detalhes?: string | null
  ): Promise<ClassCycleReportDTO> {
    const { data, error } = await this.supabase
      .from('turma_reportes_ciclo')
      .insert({
        turma_id: turmaId,
        autor_id: userId,
        motivo,
        detalhes: detalhes ?? null,
      })
      .select(
        'id, turma_id, autor_id, motivo, detalhes, status, resposta_admin, resolvido_por, resolvido_em, created_at'
      )
      .single();

    if (error) throw error;

    return this.mapReportRow(data);
  }

  async listAdminReports(
    page: number,
    limit: number,
    status: 'pendente' | 'resolvido' | 'todos'
  ): Promise<{ reports: ClassCycleReportDTO[]; total: number; totalPendentes: number }> {
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = this.supabase
      .from('turma_reportes_ciclo')
      .select(
        `
        id,
        turma_id,
        autor_id,
        motivo,
        detalhes,
        status,
        resposta_admin,
        resolvido_por,
        resolvido_em,
        created_at,
        turmas ( nome_oficial ),
        autor:usuarios!turma_reportes_ciclo_autor_id_fkey ( nome )
      `,
        { count: 'exact' }
      );

    if (status !== 'todos') {
      query = query.eq('status', status);
    }

    const [listRes, pendingCountRes] = await Promise.all([
      query.order('created_at', { ascending: false }).range(from, to),
      this.supabase
        .from('turma_reportes_ciclo')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pendente'),
    ]);

    if (listRes.error) throw listRes.error;
    if (pendingCountRes.error) throw pendingCountRes.error;

    const reports: ClassCycleReportDTO[] = (listRes.data || []).map((row) => {
      const turmaObj = Array.isArray(row.turmas) ? row.turmas[0] : row.turmas;
      const autorObj = Array.isArray(row.autor) ? row.autor[0] : row.autor;
      return {
        id: row.id,
        turmaId: row.turma_id,
        turmaNome: turmaObj?.nome_oficial ?? null,
        autorId: row.autor_id,
        autorNome: autorObj?.nome ?? null,
        motivo: row.motivo,
        detalhes: row.detalhes,
        status: row.status as ClassCycleReportStatus,
        respostaAdmin: row.resposta_admin,
        resolvidoPor: row.resolvido_por,
        resolvidoEm: row.resolvido_em,
        createdAt: row.created_at,
      };
    });

    return {
      reports,
      total: listRes.count ?? 0,
      totalPendentes: pendingCountRes.count ?? 0,
    };
  }

  async resolveReport(
    reportId: string,
    respostaAdmin?: string | null
  ): Promise<ClassCycleReportDTO> {
    const { error: rpcError } = await this.supabase.rpc('resolver_reporte_ciclo', {
      p_reporte_id: reportId,
      p_resposta_admin: respostaAdmin ?? undefined,
    });

    if (rpcError) throw rpcError;

    const { data, error } = await this.supabase
      .from('turma_reportes_ciclo')
      .select(
        'id, turma_id, autor_id, motivo, detalhes, status, resposta_admin, resolvido_por, resolvido_em, created_at'
      )
      .eq('id', reportId)
      .single();

    if (error) throw error;

    return this.mapReportRow(data);
  }

  async getClassIdentityForAdmin(turmaId: string): Promise<{
    id: string;
    nome_oficial: string;
    ciclo_letivo: string;
    turno: Database['public']['Enums']['turno_type'];
    local_sala: string | null;
    status_ciclo: string;
  } | null> {
    const { data, error } = await this.supabase
      .from('turmas')
      .select('id, nome_oficial, ciclo_letivo, turno, local_sala, status_ciclo')
      .eq('id', turmaId)
      .maybeSingle();

    if (error) throw error;
    return data;
  }
}
