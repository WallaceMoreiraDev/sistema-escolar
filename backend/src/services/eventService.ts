import { EventRepository } from '../repositories/eventRepository';
import { UserRepository } from '../repositories/userRepository';
import { ModerationService } from './moderationService';
import { RawEventWithAttachments, RawEventAttachment } from '../dtos/eventDto';
import {
  AttachmentDownloadResponseDTO,
  CreateEventPayload,
  UpdateEventPayload,
} from '@shared/types';
import { ListEventsQuery, ListAdminEventsQuery } from '@shared/schemas/eventSchema';
import {
  MAX_ATTACHMENT_BYTES,
  isInlineSafeAttachmentMimeType,
} from '@shared/constants/attachments';
import {
  AttachmentFilePayload,
  validateAttachmentSecurity,
} from '../utils/fileSecurity';
import { AppError } from '../utils/AppError';

export class EventService {
  constructor(
    private readonly eventRepo: EventRepository,
    private readonly userRepo: UserRepository,
    private readonly moderationService: ModerationService = new ModerationService()
  ) {}

  /**
   * Lista eventos da turma dentro do período solicitado (máximo 45 dias).
   * Alunos e líderes visualizam eventos de sua própria turma.
   * Administradores podem consultar eventos de sua turma ou de qualquer turma informada.
   */
  async listEvents(userId: string, query: ListEventsQuery): Promise<RawEventWithAttachments[]> {
    const userProfile = await this.userRepo.getUserProfile(userId);
    if (!userProfile) {
      throw new AppError('AUTH_UNAUTHORIZED', 401, 'Usuário não autenticado.');
    }

    const isAdmin = userProfile.role === 'ADMIN';
    let turmaId: string | undefined;

    if (isAdmin && query.turmaId) {
      turmaId = query.turmaId;
    } else if (userProfile.turmas) {
      const turma = Array.isArray(userProfile.turmas) ? userProfile.turmas[0] : userProfile.turmas;
      turmaId = turma.id;
    }

    if (!turmaId) {
      if (isAdmin) {
        throw new AppError(
          'TURMA_REQUIRED',
          400,
          'Informe o turmaId nos parâmetros para consultar eventos como administrador.'
        );
      }
      throw new AppError(
        'USER_WITHOUT_CLASS',
        400,
        'Você não está vinculado a nenhuma turma para consultar eventos.'
      );
    }

    return this.eventRepo.findEventsByPeriod(
      turmaId,
      query.startDate,
      query.endDate,
      Boolean(query.incluirArquivados)
    );
  }

  /**
   * Consulta os dados completos de um evento individual por ID (incluindo links e anexos).
   * Alunos e líderes visualizam eventos de sua própria turma.
   * Administradores podem consultar eventos de qualquer turma.
   */
  async getEventById(userId: string, eventId: string): Promise<RawEventWithAttachments> {
    const event = await this.eventRepo.findById(eventId);
    if (!event) {
      throw new AppError('NOT_FOUND', 404, 'Evento não encontrado.');
    }

    const userProfile = await this.userRepo.getUserProfile(userId);
    if (!userProfile) {
      throw new AppError('AUTH_UNAUTHORIZED', 401, 'Usuário não autenticado.');
    }

    const isAdmin = userProfile.role === 'ADMIN';

    if (!isAdmin) {
      const userTurma = Array.isArray(userProfile.turmas)
        ? userProfile.turmas[0]
        : userProfile.turmas;

      if (!userTurma || userTurma.id !== event.turma_id) {
        throw new AppError(
          'FORBIDDEN',
          403,
          'Acesso negado a este evento.'
        );
      }
    }

    return event;
  }

  /**
   * Extrai e consolida todos os textos de uma atividade para análise de moderação de conteúdo.
   */
  private extractTextForModeration(payload: CreateEventPayload | UpdateEventPayload): string {
    const parts: string[] = [];
    if (payload.materia) parts.push(payload.materia);
    if (payload.descricao) parts.push(payload.descricao);
    if (payload.anexoUrl) parts.push(payload.anexoUrl);
    if (payload.links && Array.isArray(payload.links)) {
      payload.links.forEach((l) => {
        if (l.titulo) parts.push(l.titulo);
        if (l.url) parts.push(l.url);
      });
    }
    return parts.join(' ');
  }

  /**
   * Lista todo o histórico de eventos da turma de forma paginada para gestão do Líder e Admin.
   */
  async listAdminEvents(
    userId: string,
    query: ListAdminEventsQuery
  ): Promise<{
    events: RawEventWithAttachments[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const userProfile = await this.userRepo.getUserProfile(userId);
    if (!userProfile) {
      throw new AppError('AUTH_UNAUTHORIZED', 401, 'Usuário não autenticado.');
    }

    const isAdmin = userProfile.role === 'ADMIN';
    const isLider = userProfile.role === 'LIDER';

    if (!isAdmin && !isLider) {
      throw new AppError(
        'AUTH_FORBIDDEN',
        403,
        'Apenas líderes da turma ou administradores podem acessar a gestão de atividades.'
      );
    }

    let turmaId: string | undefined;

    if (isAdmin && query.turmaId) {
      turmaId = query.turmaId;
    } else if (userProfile.turmas) {
      const turma = Array.isArray(userProfile.turmas) ? userProfile.turmas[0] : userProfile.turmas;
      turmaId = turma.id;
    }

    if (!turmaId) {
      if (isAdmin) {
        throw new AppError(
          'TURMA_REQUIRED',
          400,
          'Informe o turmaId nos parâmetros para consultar a gestão de eventos como administrador.'
        );
      }
      throw new AppError(
        'USER_WITHOUT_CLASS',
        400,
        'Você não está vinculado a nenhuma turma para consultar a gestão de eventos.'
      );
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 5;

    const { events, total } = await this.eventRepo.listAllPaginated(
      turmaId,
      page,
      limit,
      Boolean(query.incluirArquivados)
    );
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      events,
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * Cria um novo evento associado à turma do líder (ou administrada pelo admin).
   */
  async createEvent(
    userId: string,
    payload: CreateEventPayload,
    queryTurmaId?: string
  ): Promise<RawEventWithAttachments> {
    const userProfile = await this.userRepo.getUserProfile(userId);
    if (!userProfile) {
      throw new AppError('AUTH_UNAUTHORIZED', 401, 'Usuário não autenticado.');
    }

    // Consistência defensiva de data de referência <= data limite
    if (
      payload.dataReferencia &&
      new Date(payload.dataReferencia).getTime() > new Date(payload.dataHoraLimite).getTime()
    ) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'A data de referência não pode ser posterior à data e horário limite.'
      );
    }

    const isAdmin = userProfile.role === 'ADMIN';
    let turmaId: string | undefined;

    if (isAdmin && queryTurmaId) {
      turmaId = queryTurmaId;
    } else if (userProfile.turmas) {
      const turma = Array.isArray(userProfile.turmas) ? userProfile.turmas[0] : userProfile.turmas;
      turmaId = turma.id;
    }

    // Moderação de Conteúdo em Duas Camadas (Filtro Local + Gemini) com auditoria em caso de bloqueio
    const textToModerate = this.extractTextForModeration(payload);
    try {
      await this.moderationService.validate(textToModerate);
    } catch (err) {
      if (err instanceof AppError && err.code === 'CONTENT_POLICY_VIOLATION') {
        await this.eventRepo.recordSecurityIncidentSafely({
          tipo: 'MODERATION_BLOCKED',
          userId,
          turmaId: turmaId ?? null,
          recurso: 'EVENTO',
          motivo: err.message,
        });
      }
      throw err;
    }

    if (!turmaId) {
      if (isAdmin) {
        throw new AppError(
          'TURMA_REQUIRED',
          400,
          'Informe o turmaId nos parâmetros para cadastrar eventos como administrador.'
        );
      }
      throw new AppError(
        'USER_WITHOUT_CLASS',
        400,
        'Você não está vinculado a nenhuma turma para cadastrar eventos.'
      );
    }

    await this.userRepo.assertTurmaNotArchived(turmaId);

    // Trava anti-spam: máximo 20 eventos em 24h por turma (ADMIN isento)
    if (!isAdmin) {
      const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const recentCount = await this.eventRepo.countRecentEventsByClass(turmaId, sinceIso);
      if (recentCount >= 20) {
        const motivo = 'Limite diário de 20 atividades por turma atingido nas últimas 24 horas.';
        await this.eventRepo.recordSecurityIncidentSafely({
          tipo: 'EVENT_SPAM_BLOCKED',
          userId,
          turmaId,
          recurso: 'EVENTO',
          motivo,
        });
        throw new AppError('RATE_LIMIT_EXCEEDED', 429, motivo);
      }
    }

    return this.eventRepo.create({
      turma_id: turmaId,
      materia: payload.materia,
      categoria: payload.categoria,
      data_hora_limite: payload.dataHoraLimite,
      data_referencia: payload.dataReferencia,
      descricao: payload.descricao,
      anexo_url: payload.anexoUrl,
      links: payload.links,
      grupo_destinatario: payload.grupoDestinatario,
      criado_por: userId,
    });
  }

  /**
   * Atualiza um evento existente.
   * Regra de autorização: Apenas Líder da respectiva turma ou Administrador Geral.
   * Valida consistência temporal de `dataReferencia <= dataHoraLimite` considerando o registro persistido.
   */
  async updateEvent(
    userId: string,
    eventId: string,
    payload: UpdateEventPayload
  ): Promise<RawEventWithAttachments> {
    const existing = await this.eventRepo.findById(eventId);
    if (!existing) {
      throw new AppError('NOT_FOUND', 404, 'Evento não encontrado.');
    }

    const userProfile = await this.userRepo.getUserProfile(userId);
    if (!userProfile) {
      throw new AppError('AUTH_UNAUTHORIZED', 401, 'Usuário não autenticado.');
    }

    const isAdmin = userProfile.role === 'ADMIN';

    if (!isAdmin) {
      const userTurma = Array.isArray(userProfile.turmas)
        ? userProfile.turmas[0]
        : userProfile.turmas;

      if (!userTurma || userTurma.id !== existing.turma_id) {
        throw new AppError(
          'AUTH_FORBIDDEN',
          403,
          'Você não tem permissão para alterar eventos de outra turma.'
        );
      }
    }

    await this.userRepo.assertTurmaNotArchived(existing.turma_id);

    // Validação de consistência temporal contra o estado atual no banco
    const effectiveRef =
      payload.dataReferencia !== undefined ? payload.dataReferencia : existing.data_referencia;
    const effectiveLimit = payload.dataHoraLimite ?? existing.data_hora_limite;

    if (
      effectiveRef &&
      new Date(effectiveRef).getTime() > new Date(effectiveLimit).getTime()
    ) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'A data de referência não pode ser posterior à data e horário limite.'
      );
    }

    // Moderação de Conteúdo em Duas Camadas (Filtro Local + Gemini)
    const textToModerate = this.extractTextForModeration(payload);
    if (textToModerate) {
      await this.moderationService.validate(textToModerate);
    }

    return this.eventRepo.update(eventId, {
      materia: payload.materia,
      categoria: payload.categoria,
      data_hora_limite: payload.dataHoraLimite,
      data_referencia: payload.dataReferencia,
      descricao: payload.descricao,
      anexo_url: payload.anexoUrl,
      links: payload.links,
      grupo_destinatario: payload.grupoDestinatario,
    });
  }

  /**
   * Exclui um evento da turma e limpa todos os anexos físicos correspondentes no storage.
   * Regra de autorização: Apenas Líder da respectiva turma ou Administrador Geral.
   */
  async deleteEvent(userId: string, eventId: string): Promise<void> {
    const existing = await this.eventRepo.findById(eventId);
    if (!existing) {
      throw new AppError('NOT_FOUND', 404, 'Evento não encontrado.');
    }

    const userProfile = await this.userRepo.getUserProfile(userId);
    if (!userProfile) {
      throw new AppError('AUTH_UNAUTHORIZED', 401, 'Usuário não autenticado.');
    }

    const isAdmin = userProfile.role === 'ADMIN';

    if (!isAdmin) {
      const userTurma = Array.isArray(userProfile.turmas)
        ? userProfile.turmas[0]
        : userProfile.turmas;

      if (!userTurma || userTurma.id !== existing.turma_id) {
        throw new AppError(
          'AUTH_FORBIDDEN',
          403,
          'Você não tem permissão para excluir eventos de outra turma.'
        );
      }
    }

    await this.userRepo.assertTurmaNotArchived(existing.turma_id);

    // Busca anexos físicos associados para remoção no storage
    const attachments = await this.eventRepo.findAttachmentsByEventId(eventId);
    if (attachments.length > 0) {
      const storagePaths = attachments.map((a) => a.storage_path);
      await this.eventRepo.removeStorageFiles(storagePaths);
    }

    await this.eventRepo.delete(eventId);
  }

  /**
   * Alterna o status de conclusão individual da tarefa para o aluno autenticado (idempotente).
   */
  async toggleConclusao(userId: string, eventId: string): Promise<{ concluida: boolean }> {
    const event = await this.eventRepo.findById(eventId);
    if (!event) {
      throw new AppError('NOT_FOUND', 404, 'Evento não encontrado.');
    }

    if (event.arquivado_em !== null) {
      throw new AppError(
        'EVENT_ARCHIVED',
        403,
        'Eventos arquivados não podem ter o status de conclusão alterado.'
      );
    }

    await this.userRepo.assertTurmaNotArchived(event.turma_id);

    const userProfile = await this.userRepo.getUserProfile(userId);
    if (!userProfile) {
      throw new AppError('AUTH_UNAUTHORIZED', 401, 'Usuário não autenticado.');
    }

    const isAdmin = userProfile.role === 'ADMIN';
    if (!isAdmin) {
      const userTurma = Array.isArray(userProfile.turmas)
        ? userProfile.turmas[0]
        : userProfile.turmas;

      if (!userTurma || userTurma.id !== event.turma_id) {
        throw new AppError(
          'FORBIDDEN',
          403,
          'Você não tem permissão para marcar conclusão em eventos de outra turma.'
        );
      }
    }

    return this.eventRepo.toggleConclusao(userId, eventId);
  }

  // ===========================================================================
  // MÉTODOS DE ANEXOS FÍSICOS (Upload, Download Seguro, Exclusão e Expurgo)
  // ===========================================================================

  /**
   * Realiza upload de anexo físico para o evento.
   * Valida autorização, MIME type, extensão, Magic Bytes, tamanho individual (<= 5 MB)
   * e cota cumulativa (<= 5 MB por evento).
   */
  async uploadAttachment(
    userId: string,
    eventId: string,
    file: AttachmentFilePayload
  ): Promise<RawEventAttachment> {
    const userProfile = await this.userRepo.getUserProfile(userId);
    if (!userProfile) {
      throw new AppError('AUTH_UNAUTHORIZED', 401, 'Usuário não autenticado.');
    }

    const event = await this.eventRepo.findById(eventId);
    if (!event) {
      throw new AppError('NOT_FOUND', 404, 'Evento não encontrado.');
    }

    const isAdmin = userProfile.role === 'ADMIN';

    if (!isAdmin) {
      const userTurma = Array.isArray(userProfile.turmas)
        ? userProfile.turmas[0]
        : userProfile.turmas;

      if (!userTurma || userTurma.id !== event.turma_id || userProfile.role !== 'LIDER') {
        throw new AppError(
          'AUTH_FORBIDDEN',
          403,
          'Apenas líderes da respectiva turma ou administradores gerais podem enviar anexos.'
        );
      }
    }

    await this.userRepo.assertTurmaNotArchived(event.turma_id);

    // Pipeline completo de segurança: tamanho, allowlist MIME, extensão e Magic Bytes
    const validated = validateAttachmentSecurity(file);

    // Validação de cota cumulativa por evento diretamente em memória (otimização de query redundante)
    const currentTotalBytes = (event.eventos_anexos || []).reduce(
      (acc, curr) => acc + (curr.tamanho_bytes || 0),
      0
    );
    if (currentTotalBytes + validated.sizeBytes > MAX_ATTACHMENT_BYTES) {
      throw new AppError(
        'ATTACHMENT_LIMIT_EXCEEDED',
        400,
        'Cota cumulativa de 5 MB por atividade excedida. Exclua anexos anteriores para liberar espaço.'
      );
    }

    // Trava anti-abuso de Storage: máximo 15 MB de anexos por turma em 24h (ADMIN isento)
    if (!isAdmin) {
      const DAILY_CLASS_STORAGE_LIMIT = 15 * 1024 * 1024;
      const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const recentBytes = await this.eventRepo.sumRecentAttachmentBytesByClass(
        event.turma_id,
        sinceIso
      );
      if (recentBytes + validated.sizeBytes > DAILY_CLASS_STORAGE_LIMIT) {
        const motivo =
          'Limite diário de 15 MB de anexos por turma atingido nas últimas 24 horas.';
        await this.eventRepo.recordSecurityIncidentSafely({
          tipo: 'STORAGE_ABUSE_BLOCKED',
          userId,
          turmaId: event.turma_id,
          recurso: 'ANEXO_EVENTO',
          motivo,
        });
        throw new AppError('RATE_LIMIT_EXCEEDED', 429, motivo);
      }
    }

    const storagePath = `${event.turma_id}/${eventId}/${crypto.randomUUID()}-${validated.storageFileName}`;

    // Upload físico no bucket Supabase Storage
    await this.eventRepo.uploadStorageFile(storagePath, file.data, validated.mimeType);

    // Registro relacional no banco de dados com rollback de arquivo em caso de falha
    try {
      return await this.eventRepo.createAttachment({
        evento_id: eventId,
        turma_id: event.turma_id,
        nome_arquivo: validated.displayName,
        storage_path: storagePath,
        tamanho_bytes: validated.sizeBytes,
        mime_type: validated.mimeType,
        criado_por: userId,
      });
    } catch (dbError) {
      try {
        await this.eventRepo.removeStorageFiles([storagePath]);
      } catch {
        // Falha no rollback de storage ignorada (trigger/cron cobrem eventual órfão)
      }
      throw dbError;
    }
  }

  /**
   * Remove um anexo individual (físico no Storage e registro no banco).
   */
  async deleteAttachment(
    userId: string,
    eventId: string,
    anexoId: string
  ): Promise<void> {
    const userProfile = await this.userRepo.getUserProfile(userId);
    if (!userProfile) {
      throw new AppError('AUTH_UNAUTHORIZED', 401, 'Usuário não autenticado.');
    }

    const event = await this.eventRepo.findById(eventId);
    if (!event) {
      throw new AppError('NOT_FOUND', 404, 'Evento não encontrado.');
    }

    // Localiza o anexo diretamente nos anexos já carregados com o evento
    const attachment = (event.eventos_anexos || []).find((a) => a.id === anexoId);
    if (!attachment || attachment.evento_id !== eventId) {
      throw new AppError('ATTACHMENT_NOT_FOUND', 404, 'Anexo não encontrado.');
    }

    const isAdmin = userProfile.role === 'ADMIN';

    if (!isAdmin) {
      const userTurma = Array.isArray(userProfile.turmas)
        ? userProfile.turmas[0]
        : userProfile.turmas;

      if (!userTurma || userTurma.id !== event.turma_id || userProfile.role !== 'LIDER') {
        throw new AppError(
          'AUTH_FORBIDDEN',
          403,
          'Você não tem permissão para excluir anexos desta turma.'
        );
      }
    }

    await this.userRepo.assertTurmaNotArchived(event.turma_id);

    // Remove do storage e em seguida remove da tabela
    await this.eventRepo.removeStorageFiles([attachment.storage_path]);
    await this.eventRepo.deleteAttachment(anexoId);
  }

  /**
   * Gera URLs assinadas temporárias (1h) para visualização/download seguro de anexo de evento.
   * Por segurança, apenas imagens e PDF podem usar visualização `inline`; demais tipos forçam `attachment`.
   */
  async getAttachmentDownloadUrl(
    userId: string,
    eventId: string,
    anexoId: string,
    disposition: 'inline' | 'attachment' = 'inline'
  ): Promise<AttachmentDownloadResponseDTO> {
    const userProfile = await this.userRepo.getUserProfile(userId);
    if (!userProfile) {
      throw new AppError('AUTH_UNAUTHORIZED', 401, 'Usuário não autenticado.');
    }

    const event = await this.eventRepo.findById(eventId);
    if (!event) {
      throw new AppError('NOT_FOUND', 404, 'Evento não encontrado.');
    }

    // Localiza o anexo diretamente nos anexos já carregados com o evento
    const attachment = (event.eventos_anexos || []).find((a) => a.id === anexoId);
    if (!attachment || attachment.evento_id !== eventId) {
      throw new AppError('ATTACHMENT_NOT_FOUND', 404, 'Anexo não encontrado.');
    }

    const isAdmin = userProfile.role === 'ADMIN';

    if (!isAdmin) {
      const userTurma = Array.isArray(userProfile.turmas)
        ? userProfile.turmas[0]
        : userProfile.turmas;

      if (!userTurma || userTurma.id !== event.turma_id) {
        throw new AppError(
          'AUTH_FORBIDDEN',
          403,
          'Você não tem permissão para visualizar anexos de outra turma.'
        );
      }
    }

    const canServeInline =
      disposition === 'inline' && isInlineSafeAttachmentMimeType(attachment.mime_type);

    if (canServeInline) {
      const [inlineUrl, forceDownloadUrl] = await Promise.all([
        this.eventRepo.createSignedUrl(attachment.storage_path, 3600),
        this.eventRepo.createSignedUrl(attachment.storage_path, 3600, attachment.nome_arquivo),
      ]);

      return {
        downloadUrl: inlineUrl,
        forceDownloadUrl,
        nomeArquivo: attachment.nome_arquivo,
        mimeType: attachment.mime_type,
      };
    }

    const forceDownloadUrl = await this.eventRepo.createSignedUrl(
      attachment.storage_path,
      3600,
      attachment.nome_arquivo
    );

    return {
      downloadUrl: forceDownloadUrl,
      forceDownloadUrl,
      nomeArquivo: attachment.nome_arquivo,
      mimeType: attachment.mime_type,
    };
  }

  /**
   * Executa a rotina multi-bucket de auto-expurgo de anexos antigos e fila anti-órfãos.
   * Agrupa os caminhos por bucket (`eventos-anexos`, `mural-anexos`, etc.) e executa a exclusão física.
   */
  async expurgateOldAttachments(): Promise<{
    expurgatedCount: number;
    storagePaths: string[];
    byBucket: Record<string, number>;
  }> {
    const items = await this.eventRepo.expurgateOldAttachments();
    const groupedByBucket = new Map<string, string[]>();

    for (const item of items) {
      const list = groupedByBucket.get(item.bucket_name) ?? [];
      list.push(item.storage_path);
      groupedByBucket.set(item.bucket_name, list);
    }

    const byBucket: Record<string, number> = {};
    for (const [bucketName, paths] of groupedByBucket.entries()) {
      await this.eventRepo.removeStorageFilesByBucket(bucketName, paths);
      byBucket[bucketName] = paths.length;
    }

    return {
      expurgatedCount: items.length,
      storagePaths: items.map((item) => item.storage_path),
      byBucket,
    };
  }
}
