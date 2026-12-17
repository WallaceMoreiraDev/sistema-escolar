import {
  AdminUpdateClassCyclePayload,
  ArchivePreviewDTO,
  ClassCycleAuditDTO,
  ClassCycleReportDTO,
  CreateClassCycleReportPayload,
  ExecuteClassCyclePayload,
  ExecuteClassCycleResponse,
  MyClassCycleReportsDTO,
  PaginationMeta,
  RestoreArchivedEventsPayload,
  RestoreArchivedEventsResponse,
  StatusCicloTurma,
} from '@shared/types';
import { SubgrupoTurma } from '@shared/types/user.types';
import { ClassCycleRepository } from '../repositories/classCycleRepository';
import { UserRepository } from '../repositories/userRepository';
import { AppError } from '../utils/AppError';

interface DbErrorLike {
  code?: string;
  message?: string;
}

export class ClassCycleService {
  constructor(
    private readonly cycleRepo: ClassCycleRepository,
    private readonly userRepo: UserRepository
  ) {}

  private async resolveTargetTurmaId(userId: string, requestedTurmaId?: string): Promise<string> {
    const profile = await this.userRepo.getUserProfile(userId);
    if (!profile) {
      throw new AppError('AUTH_UNAUTHORIZED', 401, 'Usuário não autenticado.');
    }

    const isAdmin = profile.role === 'ADMIN';
    if (isAdmin && requestedTurmaId) {
      return requestedTurmaId;
    }

    const turma = Array.isArray(profile.turmas) ? profile.turmas[0] : profile.turmas;
    if (!turma?.id) {
      throw new AppError(
        isAdmin ? 'TURMA_REQUIRED' : 'USER_WITHOUT_CLASS',
        400,
        isAdmin
          ? 'Informe o turmaId para executar esta ação como administrador.'
          : 'Você precisa estar vinculado a uma turma para continuar.'
      );
    }

    if (!isAdmin && requestedTurmaId && requestedTurmaId !== turma.id) {
      throw new AppError('AUTH_FORBIDDEN', 403, 'Você não tem permissão para gerenciar outra turma.');
    }

    return turma.id;
  }

  private translateCycleError(error: unknown, fallbackMessage: string): never {
    if (error instanceof AppError) {
      throw error;
    }

    const dbErr = error as DbErrorLike;
    const message = dbErr?.message || '';
    const code = dbErr?.code || '';

    if (message.includes('CLASS_ARCHIVED')) {
      throw new AppError(
        'CLASS_ARCHIVED',
        403,
        'Esta turma foi encerrada/arquivada e está em modo somente leitura.'
      );
    }
    if (message.includes('FORBIDDEN') || code === '42501') {
      throw new AppError('AUTH_FORBIDDEN', 403, 'Sem permissão para executar esta ação na turma.');
    }
    if (message.includes('TURMA_NOT_FOUND') || message.includes('REPORT_NOT_FOUND') || code === 'P0002') {
      throw new AppError('NOT_FOUND', 404, 'Registro não encontrado.');
    }
    if (message.includes('INVALID_NEW_LEADER')) {
      throw new AppError(
        'INVALID_NEW_LEADER',
        400,
        'O novo líder selecionado precisa ser membro ativo desta turma.'
      );
    }
    if (message.includes('USER_WITHOUT_CLASS')) {
      throw new AppError('USER_WITHOUT_CLASS', 400, 'Você não está vinculado a nenhuma turma.');
    }
    if (message.includes('VALIDATION_ERROR') || code === '22023') {
      throw new AppError('VALIDATION_ERROR', 400, 'Dados inválidos para a operação de ciclo.');
    }
    if (code === '23505') {
      throw new AppError(
        'REPORT_ALREADY_PENDING',
        409,
        'Você já possui um reporte pendente para esta turma.'
      );
    }
    if (message.includes('REPORT_ALREADY_RESOLVED')) {
      throw new AppError(
        'REPORT_ALREADY_RESOLVED',
        409,
        'Este reporte já foi resolvido anteriormente.'
      );
    }

    throw new AppError('INTERNAL_SERVER_ERROR', 500, fallbackMessage);
  }

  async getArchivePreview(
    userId: string,
    dataCorte?: string,
    requestedTurmaId?: string
  ): Promise<ArchivePreviewDTO> {
    const turmaId = await this.resolveTargetTurmaId(userId, requestedTurmaId);
    return this.cycleRepo.getArchivePreview(turmaId, dataCorte);
  }

  async executeCycle(
    userId: string,
    payload: ExecuteClassCyclePayload
  ): Promise<ExecuteClassCycleResponse> {
    const turmaId = await this.resolveTargetTurmaId(userId, payload.turmaId);
    try {
      return await this.cycleRepo.executeCycleViaRpc(turmaId, payload);
    } catch (error) {
      this.translateCycleError(error, 'Erro ao executar a virada de ciclo da turma.');
    }
  }

  async updateStatus(
    userId: string,
    statusCiclo: StatusCicloTurma,
    requestedTurmaId?: string
  ): Promise<{ turmaId: string; statusCiclo: StatusCicloTurma }> {
    const turmaId = await this.resolveTargetTurmaId(userId, requestedTurmaId);
    try {
      return await this.cycleRepo.updateCycleStatusViaRpc(turmaId, statusCiclo);
    } catch (error) {
      this.translateCycleError(error, 'Erro ao atualizar o status do ciclo da turma.');
    }
  }

  async restoreArchivedEvents(
    userId: string,
    payload: RestoreArchivedEventsPayload
  ): Promise<RestoreArchivedEventsResponse> {
    const turmaId = await this.resolveTargetTurmaId(userId, payload.turmaId);
    try {
      return await this.cycleRepo.restoreArchivedEventsViaRpc(turmaId, payload);
    } catch (error) {
      this.translateCycleError(error, 'Erro ao restaurar eventos arquivados.');
    }
  }

  async reconfirmSubgroup(
    userId: string,
    subgrupo: SubgrupoTurma
  ): Promise<{ subgrupoTurma: SubgrupoTurma; subgrupoConfirmadoVersao: number }> {
    const turmaId = await this.resolveTargetTurmaId(userId);
    await this.userRepo.assertTurmaNotArchived(turmaId);
    try {
      return await this.cycleRepo.reconfirmSubgroupViaRpc(subgrupo);
    } catch (error) {
      this.translateCycleError(error, 'Erro ao reconfirmar subgrupo do ciclo.');
    }
  }

  async listAuditLogs(
    userId: string,
    page: number,
    limit: number,
    requestedTurmaId?: string
  ): Promise<{ logs: ClassCycleAuditDTO[]; pagination: PaginationMeta }> {
    const turmaId = await this.resolveTargetTurmaId(userId, requestedTurmaId);
    const { logs, total } = await this.cycleRepo.listAuditLogs(turmaId, page, limit);
    return {
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: total > 0 ? Math.ceil(total / limit) : 1,
      },
    };
  }

  async getMyPendingReport(userId: string): Promise<MyClassCycleReportsDTO> {
    const turmaId = await this.resolveTargetTurmaId(userId);
    return this.cycleRepo.findMyReports(turmaId, userId);
  }

  async createReport(
    userId: string,
    payload: CreateClassCycleReportPayload
  ): Promise<ClassCycleReportDTO> {
    const turmaId = await this.resolveTargetTurmaId(userId);
    try {
      return await this.cycleRepo.createReport(turmaId, userId, payload.motivo, payload.detalhes);
    } catch (error) {
      this.translateCycleError(error, 'Erro ao enviar reporte para a administração.');
    }
  }

  async adminUpdateClassCycle(
    adminId: string,
    turmaId: string,
    payload: AdminUpdateClassCyclePayload
  ): Promise<{ turmaId: string; statusCiclo?: StatusCicloTurma; leadershipTransferred: boolean }> {
    try {
      let updatedStatus: StatusCicloTurma | undefined;
      let leadershipTransferred = false;

      if (payload.novoLiderId) {
        const turma = await this.cycleRepo.getClassIdentityForAdmin(turmaId);
        if (!turma) {
          throw new AppError('CLASS_NOT_FOUND', 404, 'Turma não encontrada.');
        }
        await this.cycleRepo.executeCycleViaRpc(turmaId, {
          nomeOficial: turma.nome_oficial,
          cicloLetivo: turma.ciclo_letivo,
          turno: turma.turno,
          localSala: turma.local_sala,
          modoLideranca: 'transferir',
          novoLiderId: payload.novoLiderId,
          liderAnteriorId: payload.liderAnteriorId ?? null,
          pedirReconfirmacaoSubgrupo: false,
          gerarNovoCodigo: false,
          removerLinkIds: [],
        });
        leadershipTransferred = true;
      }

      if (payload.statusCiclo) {
        const statusRes = await this.cycleRepo.updateCycleStatusViaRpc(turmaId, payload.statusCiclo);
        updatedStatus = statusRes.statusCiclo;
      }

      void adminId;
      return { turmaId, statusCiclo: updatedStatus, leadershipTransferred };
    } catch (error) {
      this.translateCycleError(error, 'Erro ao atualizar ciclo/liderança da turma.');
    }
  }

  async listAdminReports(
    page: number,
    limit: number,
    status: 'pendente' | 'resolvido' | 'todos'
  ): Promise<{ reports: ClassCycleReportDTO[]; pagination: PaginationMeta; totalPendentes: number }> {
    const { reports, total, totalPendentes } = await this.cycleRepo.listAdminReports(
      page,
      limit,
      status
    );
    return {
      reports,
      totalPendentes,
      pagination: {
        page,
        limit,
        total,
        totalPages: total > 0 ? Math.ceil(total / limit) : 1,
      },
    };
  }

  async resolveAdminReport(
    adminId: string,
    reportId: string,
    respostaAdmin?: string | null
  ): Promise<ClassCycleReportDTO> {
    void adminId;
    try {
      return await this.cycleRepo.resolveReport(reportId, respostaAdmin);
    } catch (error) {
      this.translateCycleError(error, 'Erro ao resolver reporte de ciclo.');
    }
  }
}
