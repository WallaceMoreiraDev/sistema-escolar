import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@shared/types/database.types';
import { RawNoticeAttachment, RawNoticeWithAttachments } from '../dtos/noticeDto';

export type InsertNoticeData = Database['public']['Tables']['avisos_gerais']['Insert'];
export type UpdateNoticeData = Database['public']['Tables']['avisos_gerais']['Update'];

export interface PaginatedNoticesResult {
  notices: RawNoticeWithAttachments[];
  total: number;
}

export class NoticeRepository {
  public static readonly BUCKET_NAME = 'mural-anexos';

  private static readonly NOTICE_SELECT_FIELDS = `
    id,
    titulo,
    mensagem,
    remetente,
    badge_destaque,
    data_postagem,
    gremio_id,
    links,
    imagem_url,
    imagem_storage_path,
    avisos_gerais_anexos (
      id,
      aviso_id,
      nome_arquivo,
      storage_path,
      tamanho_bytes,
      mime_type,
      criado_por,
      created_at
    )
  `;

  constructor(private readonly supabase: SupabaseClient<Database>) {}

  /**
   * Envia arquivo físico para o bucket mural-anexos no Supabase Storage.
   */
  async uploadStorageFile(
    path: string,
    fileData: ArrayBuffer | Uint8Array,
    contentType: string
  ): Promise<void> {
    const { error } = await this.supabase.storage
      .from(NoticeRepository.BUCKET_NAME)
      .upload(path, fileData, {
        contentType,
        upsert: false,
      });

    if (error) {
      throw error;
    }
  }

  /**
   * Remove arquivos físicos do bucket mural-anexos no Supabase Storage.
   */
  async removeStorageFiles(paths: string[]): Promise<void> {
    if (!paths.length) return;
    const { error } = await this.supabase.storage
      .from(NoticeRepository.BUCKET_NAME)
      .remove(paths);

    if (error) {
      throw error;
    }
  }

  /**
   * Gera URL assinada para visualização inline ou download forçado (`Content-Disposition: attachment`).
   *
   * @param path Caminho do arquivo no bucket `mural-anexos`.
   * @param expiresIn Tempo de expiração em segundos (padrão: 86400s / 24h).
   * @param downloadFileName Quando informado, força `Content-Disposition: attachment; filename="..."`.
   */
  async createSignedUrl(
    path: string,
    expiresIn: number = 86400,
    downloadFileName?: string
  ): Promise<string> {
    const options = downloadFileName ? { download: downloadFileName } : undefined;
    const { data, error } = await this.supabase.storage
      .from(NoticeRepository.BUCKET_NAME)
      .createSignedUrl(path, expiresIn, options);

    if (error || !data?.signedUrl) {
      throw error || new Error('Falha ao gerar URL assinada do anexo do aviso.');
    }

    return data.signedUrl;
  }

  /**
   * Resolve a URL assinada caso o registro possua `imagem_storage_path` legado.
   */
  private async resolveSignedUrl(notice: RawNoticeWithAttachments): Promise<RawNoticeWithAttachments> {
    if (notice.imagem_storage_path) {
      try {
        const signedUrl = await this.createSignedUrl(notice.imagem_storage_path, 86400);
        return {
          ...notice,
          imagem_url: signedUrl,
        };
      } catch {
        return notice;
      }
    }
    return notice;
  }

  /**
   * Lista avisos gerais com paginação real no banco (GEMINI.md Seção 9.3),
   * incluindo os anexos associados ordenados por `created_at ASC`.
   */
  async listPaginated(
    page: number,
    limit: number,
    origem: 'todos' | 'escola' | 'gremio' = 'todos'
  ): Promise<PaginatedNoticesResult> {
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = this.supabase
      .from('avisos_gerais')
      .select(NoticeRepository.NOTICE_SELECT_FIELDS, { count: 'exact' });

    if (origem === 'escola') {
      query = query.is('gremio_id', null);
    } else if (origem === 'gremio') {
      query = query.not('gremio_id', 'is', null);
    }

    const { data, count, error } = await query
      .order('data_postagem', { ascending: false })
      .order('created_at', { referencedTable: 'avisos_gerais_anexos', ascending: true })
      .range(from, to);

    if (error) {
      throw error;
    }

    const rawNotices = (data || []) as unknown as RawNoticeWithAttachments[];
    const notices = await Promise.all(rawNotices.map((n) => this.resolveSignedUrl(n)));

    return {
      notices,
      total: count || 0,
    };
  }

  /**
   * Busca um aviso por ID com seus anexos associados.
   * Retorna null se não encontrado (código PGRST116).
   */
  async findById(id: string): Promise<RawNoticeWithAttachments | null> {
    const { data, error } = await this.supabase
      .from('avisos_gerais')
      .select(NoticeRepository.NOTICE_SELECT_FIELDS)
      .eq('id', id)
      .order('created_at', { referencedTable: 'avisos_gerais_anexos', ascending: true })
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    if (!data) return null;
    return this.resolveSignedUrl(data as unknown as RawNoticeWithAttachments);
  }

  /**
   * Cria um novo aviso geral.
   */
  async create(notice: InsertNoticeData): Promise<RawNoticeWithAttachments> {
    const { data, error } = await this.supabase
      .from('avisos_gerais')
      .insert({
        ...notice,
        links: notice.links ?? [],
      })
      .select(NoticeRepository.NOTICE_SELECT_FIELDS)
      .single();

    if (error || !data) {
      throw error || new Error('Falha ao inserir aviso geral.');
    }

    return this.resolveSignedUrl(data as unknown as RawNoticeWithAttachments);
  }

  /**
   * Atualiza um aviso geral existente.
   */
  async update(id: string, notice: UpdateNoticeData): Promise<RawNoticeWithAttachments | null> {
    const { data, error } = await this.supabase
      .from('avisos_gerais')
      .update(notice)
      .eq('id', id)
      .select(NoticeRepository.NOTICE_SELECT_FIELDS)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw error;
    }

    if (!data) return null;
    return this.resolveSignedUrl(data as unknown as RawNoticeWithAttachments);
  }

  /**
   * Exclui um aviso geral por ID e remove fisicamente do bucket `mural-anexos`
   * todos os anexos de `avisos_gerais_anexos` e eventual `imagem_storage_path` legado.
   */
  async delete(id: string): Promise<boolean> {
    const existing = await this.findById(id);

    const { error, count } = await this.supabase
      .from('avisos_gerais')
      .delete({ count: 'exact' })
      .eq('id', id);

    if (error) {
      throw error;
    }

    if (existing) {
      const pathsToRemove = new Set<string>();
      if (existing.imagem_storage_path) {
        pathsToRemove.add(existing.imagem_storage_path);
      }
      if (Array.isArray(existing.avisos_gerais_anexos)) {
        for (const anexo of existing.avisos_gerais_anexos) {
          if (anexo.storage_path) {
            pathsToRemove.add(anexo.storage_path);
          }
        }
      }

      if (pathsToRemove.size > 0) {
        try {
          await this.removeStorageFiles(Array.from(pathsToRemove));
        } catch (storageError) {
          console.error('Falha ao remover anexos do storage após exclusão do aviso:', storageError);
        }
      }
    }

    return (count ?? 0) > 0;
  }

  // ===========================================================================
  // MÉTODOS DE ANEXOS FÍSICOS (public.avisos_gerais_anexos)
  // ===========================================================================

  /**
   * Insere o registro de anexo físico vinculado a um aviso geral.
   */
  async createAttachment(payload: {
    aviso_id: string;
    nome_arquivo: string;
    storage_path: string;
    tamanho_bytes: number;
    mime_type: string;
    criado_por: string;
  }): Promise<RawNoticeAttachment> {
    const { data, error } = await this.supabase
      .from('avisos_gerais_anexos')
      .insert({
        aviso_id: payload.aviso_id,
        nome_arquivo: payload.nome_arquivo,
        storage_path: payload.storage_path,
        tamanho_bytes: payload.tamanho_bytes,
        mime_type: payload.mime_type,
        criado_por: payload.criado_por,
      })
      .select('id, aviso_id, nome_arquivo, storage_path, tamanho_bytes, mime_type, criado_por, created_at')
      .single();

    if (error || !data) {
      throw error || new Error('Falha ao registrar anexo do aviso no banco de dados.');
    }

    return data as RawNoticeAttachment;
  }

  /**
   * Remove o registro do anexo da tabela `avisos_gerais_anexos`.
   */
  async deleteAttachment(anexoId: string): Promise<void> {
    const { error } = await this.supabase
      .from('avisos_gerais_anexos')
      .delete()
      .eq('id', anexoId);

    if (error) {
      throw error;
    }
  }
}
