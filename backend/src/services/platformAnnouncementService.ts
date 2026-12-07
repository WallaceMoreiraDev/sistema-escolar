import {
  ActiveAnnouncementsResponseDTO,
  CreatePlatformAnnouncementPayload,
  DismissAnnouncementResponseDTO,
  UpdatePlatformAnnouncementPayload,
} from '@shared/types/platformAnnouncement.types';
import {
  PlatformAnnouncementDTOConverter,
  RawPlatformAnnouncementWithTurma,
} from '../dtos/platformAnnouncementDto';
import {
  PlatformAnnouncementRepository,
  UpdatePlatformAnnouncementData,
} from '../repositories/platformAnnouncementRepository';
import { AppError } from '../utils/AppError';

export interface PaginatedAnnouncementsServiceResult {
  announcements: RawPlatformAnnouncementWithTurma[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * Camada de Serviço para o CMS Dinâmico de Comunicados da Plataforma e exibição segmentada.
 */
export class PlatformAnnouncementService {
  private static readonly MAX_ACTIVE_BANNERS = 3;

  constructor(private readonly repo: PlatformAnnouncementRepository) {}

  /**
   * Lista comunicados paginados para administração (Admin Geral).
   */
  async listAdminAnnouncements(
    page: number,
    limit: number
  ): Promise<PaginatedAnnouncementsServiceResult> {
    const safePage = page > 0 ? page : 1;
    const safeLimit = limit > 0 ? limit : 5;

    const { announcements, total } = await this.repo.listPaginated(safePage, safeLimit);
    const totalPages = total > 0 ? Math.ceil(total / safeLimit) : 1;

    return {
      announcements,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages,
      },
    };
  }

  /**
   * Cria um novo comunicado da plataforma validando consistência de segmentação e CTA.
   */
  async createAnnouncement(
    userId: string,
    payload: CreatePlatformAnnouncementPayload
  ): Promise<RawPlatformAnnouncementWithTurma> {
    const publicoAlvo = payload.publicoAlvo ?? 'TODOS';
    const turmaId = publicoAlvo === 'TURMA_ESPECIFICA' ? payload.turmaId ?? null : null;

    if (publicoAlvo === 'TURMA_ESPECIFICA') {
      if (!turmaId) {
        throw new AppError(
          'VALIDATION_ERROR',
          400,
          'Selecione uma turma quando o público-alvo for TURMA_ESPECIFICA.'
        );
      }
      const exists = await this.repo.turmaExists(turmaId);
      if (!exists) {
        throw new AppError(
          'NOT_FOUND',
          404,
          'Turma não encontrada para segmentação do comunicado.'
        );
      }
    }

    try {
      return await this.repo.create({
        tipo: payload.tipo,
        estilo: payload.estilo ?? 'info',
        titulo: payload.titulo,
        mensagem: payload.mensagem,
        cta_label: payload.ctaLabel ?? null,
        cta_url: payload.ctaUrl ?? null,
        publico_alvo: publicoAlvo,
        turma_id: turmaId,
        dispensavel: payload.dispensavel ?? true,
        ativo: payload.ativo ?? true,
        expira_em: payload.expiraEm ? new Date(payload.expiraEm).toISOString() : null,
        criado_por: userId,
      });
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: string }).code === '23503'
      ) {
        throw new AppError(
          'NOT_FOUND',
          404,
          'Turma não encontrada para segmentação do comunicado.'
        );
      }
      throw error;
    }
  }

  /**
   * Atualiza um comunicado existente validando consistência de `publicoAlvo`/`turmaId`
   * e `ctaLabel`/`ctaUrl` contra o estado persistido no banco.
   */
  async updateAnnouncement(
    id: string,
    payload: UpdatePlatformAnnouncementPayload
  ): Promise<RawPlatformAnnouncementWithTurma> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new AppError('NOT_FOUND', 404, 'Comunicado não encontrado.');
    }

    const effectiveAudience = payload.publicoAlvo ?? existing.publico_alvo;
    let effectiveTurmaId =
      payload.turmaId !== undefined ? payload.turmaId : existing.turma_id;

    if (effectiveAudience === 'TURMA_ESPECIFICA') {
      if (!effectiveTurmaId) {
        throw new AppError(
          'VALIDATION_ERROR',
          400,
          'Selecione uma turma quando o público-alvo for TURMA_ESPECIFICA.'
        );
      }
      const exists = await this.repo.turmaExists(effectiveTurmaId);
      if (!exists) {
        throw new AppError(
          'NOT_FOUND',
          404,
          'Turma não encontrada para segmentação do comunicado.'
        );
      }
    } else {
      effectiveTurmaId = null;
    }

    const effectiveCtaLabel =
      payload.ctaLabel !== undefined ? payload.ctaLabel : existing.cta_label;
    const effectiveCtaUrl =
      payload.ctaUrl !== undefined ? payload.ctaUrl : existing.cta_url;

    if (Boolean(effectiveCtaLabel) !== Boolean(effectiveCtaUrl)) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'ctaLabel e ctaUrl devem ser informados ou removidos em conjunto.'
      );
    }

    const updateData: UpdatePlatformAnnouncementData = {
      publico_alvo: effectiveAudience,
      turma_id: effectiveTurmaId,
    };

    if (payload.tipo !== undefined) updateData.tipo = payload.tipo;
    if (payload.estilo !== undefined) updateData.estilo = payload.estilo;
    if (payload.titulo !== undefined) updateData.titulo = payload.titulo;
    if (payload.mensagem !== undefined) updateData.mensagem = payload.mensagem;
    if (payload.ctaLabel !== undefined) updateData.cta_label = payload.ctaLabel;
    if (payload.ctaUrl !== undefined) updateData.cta_url = payload.ctaUrl;
    if (payload.dispensavel !== undefined) updateData.dispensavel = payload.dispensavel;
    if (payload.ativo !== undefined) updateData.ativo = payload.ativo;
    if (payload.expiraEm !== undefined) {
      updateData.expira_em = payload.expiraEm
        ? new Date(payload.expiraEm).toISOString()
        : null;
    }

    const updated = await this.repo.update(id, updateData);
    if (!updated) {
      throw new AppError('NOT_FOUND', 404, 'Comunicado não encontrado para atualização.');
    }

    return updated;
  }

  /**
   * Exclui permanentemente um comunicado (e em cascata suas dispensas).
   */
  async deleteAnnouncement(id: string): Promise<void> {
    const deleted = await this.repo.delete(id);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 404, 'Comunicado não encontrado para exclusão.');
    }
  }

  /**
   * Verifica em memória se um comunicado é elegível para o perfil do usuário autenticado.
   * Garante que administradores (que têm SELECT amplo na RLS para gestão do CMS)
   * visualizem em `/api/comunicados-ativos` apenas os comunicados destinados ao seu próprio perfil.
   */
  private isEligibleForAudience(
    item: RawPlatformAnnouncementWithTurma,
    userProfile: { role: string; turmaId: string | null }
  ): boolean {
    switch (item.publico_alvo) {
      case 'TODOS':
        return true;
      case 'COM_TURMA':
        return userProfile.turmaId !== null;
      case 'SEM_TURMA':
        return userProfile.turmaId === null;
      case 'APENAS_LIDERES':
        return userProfile.role === 'LIDER';
      case 'TURMA_ESPECIFICA':
        return Boolean(item.turma_id) && userProfile.turmaId === item.turma_id;
      default:
        return false;
    }
  }

  /**
   * Retorna os comunicados ativos elegíveis para o usuário autenticado,
   * excluindo os já dispensados e respeitando os tetos de UI (3 banners + 1 modal).
   */
  async listActiveForUser(userId: string): Promise<ActiveAnnouncementsResponseDTO> {
    const [eligible, dismissedIds, userProfile] = await Promise.all([
      this.repo.listActiveEligible(),
      this.repo.listDismissedIdsByUser(userId),
      this.repo.findUserAudienceProfile(userId),
    ]);

    if (!userProfile) {
      return { banners: [], modal: null };
    }

    const dismissedSet = new Set(dismissedIds);
    const visible = eligible.filter(
      (item) =>
        this.isEligibleForAudience(item, userProfile) &&
        !(item.dispensavel && dismissedSet.has(item.id))
    );

    const banners = visible
      .filter((item) => item.tipo === 'BANNER')
      .slice(0, PlatformAnnouncementService.MAX_ACTIVE_BANNERS)
      .map((item) => PlatformAnnouncementDTOConverter.toDTO(item));

    const firstModal = visible.find((item) => item.tipo === 'MODAL') ?? null;

    return {
      banners,
      modal: firstModal ? PlatformAnnouncementDTOConverter.toDTO(firstModal) : null,
    };
  }

  /**
   * Registra de forma idempotente que o usuário dispensou um comunicado elegível e dispensável.
   */
  async dismissForUser(
    userId: string,
    announcementId: string
  ): Promise<DismissAnnouncementResponseDTO> {
    const [announcement, userProfile] = await Promise.all([
      this.repo.findById(announcementId),
      this.repo.findUserAudienceProfile(userId),
    ]);

    if (
      !announcement ||
      !userProfile ||
      !announcement.ativo ||
      (announcement.expira_em && new Date(announcement.expira_em).getTime() <= Date.now()) ||
      !this.isEligibleForAudience(announcement, userProfile)
    ) {
      throw new AppError('NOT_FOUND', 404, 'Comunicado não encontrado ou indisponível.');
    }

    if (!announcement.dispensavel) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'Este comunicado é obrigatório e não pode ser dispensado.'
      );
    }

    await this.repo.dismissForUser(announcementId, userId);
    return { dismissed: true };
  }
}
