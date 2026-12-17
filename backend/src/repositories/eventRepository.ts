import { SupabaseClient } from '@supabase/supabase-js';
import { Database, Json } from '@shared/types/database.types';
import { EventLinkDTO, GrupoDestinatario } from '@shared/types/event.types';
import { RawEventWithAttachments, RawEventAttachment } from '../dtos/eventDto';
import { SecurityIncidentType } from '@shared/types';

export interface ExpurgatedAttachmentItem {
  bucket_name: string;
  storage_path: string;
}

export class EventRepository {
  private static readonly BUCKET_NAME = 'eventos-anexos';

  private static readonly EVENT_SELECT_FIELDS = `
    id,
    turma_id,
    materia,
    categoria,
    data_hora_limite,
    data_referencia,
    descricao,
    anexo_url,
    links,
    grupo_destinatario,
    arquivado_em,
    criado_por,
    created_at,
    eventos_anexos (
      id,
      evento_id,
      turma_id,
      nome_arquivo,
      storage_path,
      tamanho_bytes,
      mime_type,
      criado_por,
      created_at
    ),
    usuario_tarefas_concluidas (
      user_id
    )
  `;

  constructor(private readonly supabase: SupabaseClient<Database>) {}

  /**
   * Busca eventos de uma turma que ocorrem ou intersectam o período solicitado `[startDate, endDate]`.
   * Retorna eventos cuja `data_hora_limite` está dentro do período OU cujo intervalo
   * `[data_referencia, data_hora_limite]` intersecta `[startDate, endDate]`.
   * Ordena cronologicamente de forma ascendente (`data_hora_limite ASC`).
   */
  async findEventsByPeriod(
    turmaId: string,
    startDate: string,
    endDate: string,
    incluirArquivados = false
  ): Promise<RawEventWithAttachments[]> {
    const startIso = new Date(startDate).toISOString();
    const endIso = new Date(endDate).toISOString();

    let query = this.supabase
      .from('eventos')
      .select(EventRepository.EVENT_SELECT_FIELDS)
      .eq('turma_id', turmaId)
      .or(
        `and(data_hora_limite.gte.${startIso},data_hora_limite.lte.${endIso}),and(data_referencia.not.is.null,data_referencia.lte.${endIso},data_hora_limite.gte.${startIso})`
      );

    if (!incluirArquivados) {
      query = query.is('arquivado_em', null);
    }

    const { data, error } = await query.order('data_hora_limite', { ascending: true });

    if (error) {
      throw error;
    }

    return (data || []) as unknown as RawEventWithAttachments[];
  }

  /**
   * Lista todos os eventos de uma turma com paginação no banco (LIMIT / OFFSET via range).
   * Ordena por data_hora_limite descendente (mais recentes/futuras primeiro).
   * Retorna os eventos com anexos, links e status de conclusão, além do total de registros.
   */
  async listAllPaginated(
    turmaId: string,
    page: number,
    limit: number,
    incluirArquivados = false
  ): Promise<{ events: RawEventWithAttachments[]; total: number }> {
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = this.supabase
      .from('eventos')
      .select(EventRepository.EVENT_SELECT_FIELDS, { count: 'exact' })
      .eq('turma_id', turmaId);

    if (!incluirArquivados) {
      query = query.is('arquivado_em', null);
    }

    const { data, count, error } = await query
      .order('data_hora_limite', { ascending: false })
      .range(from, to);

    if (error) {
      throw error;
    }

    return {
      events: (data || []) as unknown as RawEventWithAttachments[],
      total: count ?? 0,
    };
  }

  /**
   * Busca um evento específico por seu ID único, com links, anexos e status de conclusão.
   */
  async findById(id: string): Promise<RawEventWithAttachments | null> {
    const { data, error } = await this.supabase
      .from('eventos')
      .select(EventRepository.EVENT_SELECT_FIELDS)
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data as unknown as RawEventWithAttachments;
  }

  /**
   * Insere um novo evento de turma no banco de dados com links JSONB, data de referência e grupo destinatário.
   */
  async create(payload: {
    turma_id: string;
    materia: string;
    categoria: Database['public']['Enums']['evento_categoria'];
    data_hora_limite: string;
    data_referencia?: string | null;
    descricao?: string | null;
    anexo_url?: string | null;
    links?: EventLinkDTO[] | null;
    grupo_destinatario?: GrupoDestinatario;
    criado_por: string;
  }): Promise<RawEventWithAttachments> {
    const linksValue: NonNullable<Json> = payload.links
      ? (payload.links as unknown as NonNullable<Json>)
      : [];

    const { data, error } = await this.supabase
      .from('eventos')
      .insert({
        turma_id: payload.turma_id,
        materia: payload.materia,
        categoria: payload.categoria,
        data_hora_limite: new Date(payload.data_hora_limite).toISOString(),
        data_referencia: payload.data_referencia
          ? new Date(payload.data_referencia).toISOString()
          : null,
        descricao: payload.descricao ?? null,
        anexo_url: payload.anexo_url ?? null,
        links: linksValue,
        grupo_destinatario: payload.grupo_destinatario ?? 'TODOS',
        criado_por: payload.criado_por,
      })
      .select(EventRepository.EVENT_SELECT_FIELDS)
      .single();

    if (error || !data) {
      throw error || new Error('Falha ao inserir o evento.');
    }

    return data as unknown as RawEventWithAttachments;
  }

  /**
   * Atualiza os campos de um evento existente, incluindo links JSONB, data de referência e grupo destinatário.
   */
  async update(
    id: string,
    payload: {
      materia?: string;
      categoria?: Database['public']['Enums']['evento_categoria'];
      data_hora_limite?: string;
      data_referencia?: string | null;
      descricao?: string | null;
      anexo_url?: string | null;
      links?: EventLinkDTO[] | null;
      grupo_destinatario?: GrupoDestinatario;
    }
  ): Promise<RawEventWithAttachments> {
    const updateData: Database['public']['Tables']['eventos']['Update'] = {};

    if (payload.materia !== undefined) updateData.materia = payload.materia;
    if (payload.categoria !== undefined) updateData.categoria = payload.categoria;
    if (payload.data_hora_limite !== undefined) {
      updateData.data_hora_limite = new Date(payload.data_hora_limite).toISOString();
    }
    if (payload.data_referencia !== undefined) {
      updateData.data_referencia = payload.data_referencia
        ? new Date(payload.data_referencia).toISOString()
        : null;
    }
    if (payload.descricao !== undefined) updateData.descricao = payload.descricao;
    if (payload.anexo_url !== undefined) updateData.anexo_url = payload.anexo_url;
    if (payload.links !== undefined) {
      updateData.links = payload.links
        ? (payload.links as unknown as NonNullable<Json>)
        : [];
    }
    if (payload.grupo_destinatario !== undefined) {
      updateData.grupo_destinatario = payload.grupo_destinatario;
    }

    const { data, error } = await this.supabase
      .from('eventos')
      .update(updateData)
      .eq('id', id)
      .select(EventRepository.EVENT_SELECT_FIELDS)
      .single();

    if (error || !data) {
      throw error || new Error('Falha ao atualizar o evento.');
    }

    return data as unknown as RawEventWithAttachments;
  }

  /**
   * Alterna o status de conclusão individual da tarefa para o aluno (idempotente).
   * Se já concluído, remove o registro (DELETE); se não concluído, insere (INSERT).
   */
  async toggleConclusao(userId: string, eventoId: string): Promise<{ concluida: boolean }> {
    const { data, error: selectError } = await this.supabase
      .from('usuario_tarefas_concluidas')
      .select('user_id')
      .eq('user_id', userId)
      .eq('evento_id', eventoId)
      .maybeSingle();

    if (selectError) {
      throw selectError;
    }

    if (data) {
      const { error: deleteError } = await this.supabase
        .from('usuario_tarefas_concluidas')
        .delete()
        .eq('user_id', userId)
        .eq('evento_id', eventoId);

      if (deleteError) {
        throw deleteError;
      }

      return { concluida: false };
    } else {
      const { error: insertError } = await this.supabase
        .from('usuario_tarefas_concluidas')
        .insert({
          user_id: userId,
          evento_id: eventoId,
        });

      if (insertError) {
        throw insertError;
      }

      return { concluida: true };
    }
  }

  /**
   * Exclui um evento da turma.
   */
  async delete(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('eventos')
      .delete()
      .eq('id', id);

    if (error) {
      throw error;
    }
  }

  // ===========================================================================
  // MÉTODOS DE ANEXOS FÍSICOS (public.eventos_anexos)
  // ===========================================================================

  /**
   * Insere o registro cadastral do anexo na tabela eventos_anexos.
   */
  async createAttachment(payload: {
    evento_id: string;
    turma_id: string;
    nome_arquivo: string;
    storage_path: string;
    tamanho_bytes: number;
    mime_type: string;
    criado_por: string;
  }): Promise<RawEventAttachment> {
    const { data, error } = await this.supabase
      .from('eventos_anexos')
      .insert({
        evento_id: payload.evento_id,
        turma_id: payload.turma_id,
        nome_arquivo: payload.nome_arquivo,
        storage_path: payload.storage_path,
        tamanho_bytes: payload.tamanho_bytes,
        mime_type: payload.mime_type,
        criado_por: payload.criado_por,
      })
      .select('id, evento_id, turma_id, nome_arquivo, storage_path, tamanho_bytes, mime_type, criado_por, created_at')
      .single();

    if (error || !data) {
      throw error || new Error('Falha ao registrar anexo no banco de dados.');
    }

    return data as RawEventAttachment;
  }

  /**
   * Busca anexo pelo seu ID.
   */
  async findAttachmentById(anexoId: string): Promise<RawEventAttachment | null> {
    const { data, error } = await this.supabase
      .from('eventos_anexos')
      .select('id, evento_id, turma_id, nome_arquivo, storage_path, tamanho_bytes, mime_type, criado_por, created_at')
      .eq('id', anexoId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    return data as RawEventAttachment;
  }

  /**
   * Busca todos os anexos vinculados a um evento específico.
   */
  async findAttachmentsByEventId(eventoId: string): Promise<RawEventAttachment[]> {
    const { data, error } = await this.supabase
      .from('eventos_anexos')
      .select('id, evento_id, turma_id, nome_arquivo, storage_path, tamanho_bytes, mime_type, criado_por, created_at')
      .eq('evento_id', eventoId);

    if (error) {
      throw error;
    }

    return (data || []) as RawEventAttachment[];
  }

  /**
   * Calcula a soma cumulativa em bytes de todos os anexos já cadastrados para um evento.
   */
  async getEventAttachmentsTotalBytes(eventoId: string): Promise<number> {
    const { data, error } = await this.supabase
      .from('eventos_anexos')
      .select('tamanho_bytes')
      .eq('evento_id', eventoId);

    if (error) {
      throw error;
    }

    return (data || []).reduce((acc, curr) => acc + curr.tamanho_bytes, 0);
  }

  /**
   * Remove o registro do anexo da tabela eventos_anexos.
   */
  async deleteAttachment(anexoId: string): Promise<void> {
    const { error } = await this.supabase
      .from('eventos_anexos')
      .delete()
      .eq('id', anexoId);

    if (error) {
      throw error;
    }
  }

  /**
   * Executa a procedure RPC multi-bucket `expurgar_anexos_sistema()`.
   * Remove anexos de eventos expirados há mais de 7 dias e drena a fila de deleção multi-bucket.
   * Retorna os pares `{ bucket_name, storage_path }` para deleção física nos respectivos buckets.
   */
  async expurgateOldAttachments(): Promise<ExpurgatedAttachmentItem[]> {
    const { data, error } = await this.supabase.rpc('expurgar_anexos_sistema');

    if (error) {
      throw error;
    }

    return (data || []).map((row) => ({
      bucket_name: row.bucket_name,
      storage_path: row.storage_path,
    }));
  }

  // ===========================================================================
  // MÉTODOS DE SUPABASE STORAGE (Bucket: eventos-anexos e Multi-Bucket)
  // ===========================================================================

  /**
   * Envia arquivo físico para o bucket eventos-anexos no Supabase Storage.
   */
  async uploadStorageFile(
    path: string,
    fileData: ArrayBuffer | Uint8Array,
    contentType: string
  ): Promise<void> {
    const { error } = await this.supabase.storage
      .from(EventRepository.BUCKET_NAME)
      .upload(path, fileData, {
        contentType,
        upsert: false,
      });

    if (error) {
      throw error;
    }
  }

  /**
   * Remove arquivos físicos do bucket eventos-anexos no Supabase Storage.
   */
  async removeStorageFiles(paths: string[]): Promise<void> {
    return this.removeStorageFilesByBucket(EventRepository.BUCKET_NAME, paths);
  }

  /**
   * Remove arquivos físicos de um bucket específico no Supabase Storage (suporte a expurgo multi-bucket).
   */
  async removeStorageFilesByBucket(bucketName: string, paths: string[]): Promise<void> {
    if (!paths.length) return;
    const { error } = await this.supabase.storage
      .from(bucketName)
      .remove(paths);

    if (error) {
      throw error;
    }
  }

  /**
   * Gera URL assinada temporária para visualização inline ou download forçado (`Content-Disposition: attachment`).
   *
   * @param path Caminho do arquivo no bucket `eventos-anexos`.
   * @param expiresIn Tempo de expiração da URL em segundos (padrão: 3600s / 1 hora).
   * @param downloadFileName Quando informado, força `Content-Disposition: attachment; filename="..."`.
   */
  async createSignedUrl(
    path: string,
    expiresIn: number = 3600,
    downloadFileName?: string
  ): Promise<string> {
    const options = downloadFileName ? { download: downloadFileName } : undefined;
    const { data, error } = await this.supabase.storage
      .from(EventRepository.BUCKET_NAME)
      .createSignedUrl(path, expiresIn, options);

    if (error || !data?.signedUrl) {
      throw error || new Error('Falha ao gerar URL assinada do anexo.');
    }

    return data.signedUrl;
  }

  /**
   * Conta quantos eventos foram criados na turma nas últimas 24 horas (trava anti-spam).
   */
  async countRecentEventsByClass(turmaId: string, sinceIso: string): Promise<number> {
    const { count, error } = await this.supabase
      .from('eventos')
      .select('id', { count: 'exact', head: true })
      .eq('turma_id', turmaId)
      .gte('created_at', sinceIso);

    if (error) {
      throw error;
    }

    return count ?? 0;
  }

  /**
   * Soma os bytes enviados em anexos pela turma nas últimas 24 horas (trava anti-abuso de Storage).
   */
  async sumRecentAttachmentBytesByClass(turmaId: string, sinceIso: string): Promise<number> {
    const { data, error } = await this.supabase
      .from('eventos_anexos')
      .select('tamanho_bytes')
      .eq('turma_id', turmaId)
      .gte('created_at', sinceIso);

    if (error) {
      throw error;
    }

    return (data || []).reduce((acc, row) => acc + (row.tamanho_bytes || 0), 0);
  }

  /**
   * Registra incidente de segurança via RPC `registrar_incidente_seguranca` de forma fail-safe.
   */
  async recordSecurityIncidentSafely(params: {
    tipo: SecurityIncidentType;
    userId: string;
    turmaId?: string | null;
    recurso: string;
    motivo: string;
  }): Promise<void> {
    try {
      await this.supabase.rpc('registrar_incidente_seguranca', {
        p_tipo: params.tipo,
        p_user_id: params.userId,
        p_turma_id: params.turmaId ?? undefined,
        p_recurso: params.recurso,
        p_motivo: params.motivo,
      });
    } catch {
      // Falha silenciosa intencional para não mascarar o erro principal
    }
  }
}
