import { Context } from 'hono';
import {
  AdminUpdateClassCyclePayload,
  ApiResponse,
  ArchivePreviewDTO,
  ClassCycleAuditDTO,
  ClassCycleReportDTO,
  CreateClassCycleReportPayload,
  ExecuteClassCyclePayload,
  ExecuteClassCycleResponse,
  MyClassCycleReportsDTO,
  ResolveClassCycleReportPayload,
  RestoreArchivedEventsPayload,
  RestoreArchivedEventsResponse,
  StatusCicloTurma,
  UpdateClassCycleStatusPayload,
} from '@shared/types';
import { SubgrupoTurma } from '@shared/types/user.types';
import { validateEnv } from '../env';
import { ClassCycleRepository } from '../repositories/classCycleRepository';
import { UserRepository } from '../repositories/userRepository';
import { ClassCycleService } from '../services/classCycleService';
import { PushDispatcherService } from '../services/pushDispatcherService';

function scheduleBestEffortPush(
  c: Context,
  params: {
    turmaId: string;
    title: string;
    body: string;
    url?: string;
    autorId?: string | null;
    novoLiderId?: string | null;
  }
): void {
  const env = validateEnv(c.env);
  const dispatcher = PushDispatcherService.fromEnv(env);
  if (!dispatcher) return;

  const task = dispatcher
    .dispatchClassCycleUpdate(params)
    .then((stats) => {
      console.info(
        JSON.stringify({
          event: 'push_class_cycle_dispatched',
          sentCount: stats.sentCount,
          expiredRemovedCount: stats.expiredRemovedCount,
          failedCount: stats.failedCount,
        })
      );
    })
    .catch((err) => {
      console.error(
        JSON.stringify({
          event: 'push_class_cycle_failed',
          errorName: err instanceof Error ? err.name : 'UnknownError',
        })
      );
    });

  try {
    const executionCtx = c.executionCtx;
    if (executionCtx && typeof executionCtx.waitUntil === 'function') {
      executionCtx.waitUntil(task);
    }
  } catch {
    void task;
  }
}

export class ClassCycleController {
  static async getArchivePreview(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const query = (c.get('validQuery') as { dataCorte?: string; turmaId?: string }) || {};

    const service = new ClassCycleService(
      new ClassCycleRepository(supabase),
      new UserRepository(supabase)
    );

    const preview = await service.getArchivePreview(user.id, query.dataCorte, query.turmaId);
    const response: ApiResponse<ArchivePreviewDTO> = {
      success: true,
      data: preview,
    };
    return c.json(response, 200);
  }

  static async executeCycle(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const payload = c.get('validBody') as ExecuteClassCyclePayload;

    const service = new ClassCycleService(
      new ClassCycleRepository(supabase),
      new UserRepository(supabase)
    );

    const result = await service.executeCycle(user.id, payload);

    scheduleBestEffortPush(c, {
      turmaId: result.turmaId,
      title: `Turma atualizada para ${result.cicloLetivo}`,
      body: `A turma foi atualizada para ${result.nomeOficial}. Confira o calendário e seu subgrupo.`,
      url: '/app/minha-turma',
      autorId: user.id,
      novoLiderId: payload.modoLideranca === 'transferir' ? (payload.novoLiderId ?? null) : null,
    });

    const response: ApiResponse<ExecuteClassCycleResponse> = {
      success: true,
      data: result,
    };
    return c.json(response, 200);
  }

  static async updateStatus(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const payload = c.get('validBody') as UpdateClassCycleStatusPayload;

    const service = new ClassCycleService(
      new ClassCycleRepository(supabase),
      new UserRepository(supabase)
    );

    const result = await service.updateStatus(user.id, payload.statusCiclo, payload.turmaId);

    // Web Push apenas na retomada (nunca em pausa simples para evitar spam)
    if (result.statusCiclo === 'ativa') {
      scheduleBestEffortPush(c, {
        turmaId: result.turmaId,
        title: 'Ciclo da turma retomado',
        body: 'Sua turma voltou ao modo ativo no Prumo. Confira as novidades no painel.',
        url: '/app/minha-turma',
        autorId: user.id,
      });
    }

    const response: ApiResponse<{ turmaId: string; statusCiclo: StatusCicloTurma }> = {
      success: true,
      data: result,
    };
    return c.json(response, 200);
  }

  static async restoreEvents(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const payload = c.get('validBody') as RestoreArchivedEventsPayload;

    const service = new ClassCycleService(
      new ClassCycleRepository(supabase),
      new UserRepository(supabase)
    );

    const result = await service.restoreArchivedEvents(user.id, payload);
    const response: ApiResponse<RestoreArchivedEventsResponse> = {
      success: true,
      data: result,
    };
    return c.json(response, 200);
  }

  static async listAuditLogs(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const query = (c.get('validQuery') as { page: number; limit: number; turmaId?: string }) || {
      page: 1,
      limit: 10,
    };

    const service = new ClassCycleService(
      new ClassCycleRepository(supabase),
      new UserRepository(supabase)
    );

    const { logs, pagination } = await service.listAuditLogs(
      user.id,
      query.page,
      query.limit,
      query.turmaId
    );
    const response: ApiResponse<ClassCycleAuditDTO[]> = {
      success: true,
      data: logs,
      meta: { pagination },
    };
    return c.json(response, 200);
  }

  static async reconfirmSubgroup(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const { subgrupo } = c.get('validBody') as { subgrupo: SubgrupoTurma };

    const service = new ClassCycleService(
      new ClassCycleRepository(supabase),
      new UserRepository(supabase)
    );

    const result = await service.reconfirmSubgroup(user.id, subgrupo);
    const response: ApiResponse<{
      subgrupoTurma: SubgrupoTurma;
      subgrupoConfirmadoVersao: number;
    }> = {
      success: true,
      data: result,
    };
    return c.json(response, 200);
  }

  static async getMyPendingReport(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');

    const service = new ClassCycleService(
      new ClassCycleRepository(supabase),
      new UserRepository(supabase)
    );

    const report = await service.getMyPendingReport(user.id);
    const response: ApiResponse<MyClassCycleReportsDTO> = {
      success: true,
      data: report,
    };
    return c.json(response, 200);
  }

  static async createReport(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const payload = c.get('validBody') as CreateClassCycleReportPayload;

    const service = new ClassCycleService(
      new ClassCycleRepository(supabase),
      new UserRepository(supabase)
    );

    const report = await service.createReport(user.id, payload);
    const response: ApiResponse<ClassCycleReportDTO> = {
      success: true,
      data: report,
    };
    return c.json(response, 201);
  }

  static async adminUpdateClassCycle(c: Context) {
    const supabase = c.get('supabase');
    const admin = c.get('user');
    const { id } = c.get('validParams') as { id: string };
    const payload = c.get('validBody') as AdminUpdateClassCyclePayload;

    const service = new ClassCycleService(
      new ClassCycleRepository(supabase),
      new UserRepository(supabase)
    );

    const result = await service.adminUpdateClassCycle(admin.id, id, payload);

    if (result.leadershipTransferred) {
      scheduleBestEffortPush(c, {
        turmaId: id,
        title: 'Liderança da turma atualizada',
        body: 'A administração atualizou a liderança responsável pela sua turma.',
        url: '/app/minha-turma',
        autorId: admin.id,
        novoLiderId: payload.novoLiderId ?? null,
      });
    } else if (result.statusCiclo === 'ativa') {
      scheduleBestEffortPush(c, {
        turmaId: id,
        title: 'Ciclo da turma retomado',
        body: 'Sua turma voltou ao modo ativo no Prumo.',
        url: '/app/minha-turma',
        autorId: admin.id,
      });
    }

    const response: ApiResponse<{
      turmaId: string;
      statusCiclo?: StatusCicloTurma;
      leadershipTransferred: boolean;
    }> = {
      success: true,
      data: result,
    };
    return c.json(response, 200);
  }

  static async listAdminReports(c: Context) {
    const supabase = c.get('supabase');
    const query = (c.get('validQuery') as {
      page: number;
      limit: number;
      status: 'pendente' | 'resolvido' | 'todos';
    }) || { page: 1, limit: 10, status: 'pendente' };

    const service = new ClassCycleService(
      new ClassCycleRepository(supabase),
      new UserRepository(supabase)
    );

    const { reports, pagination, totalPendentes } = await service.listAdminReports(
      query.page,
      query.limit,
      query.status
    );
    const response: ApiResponse<ClassCycleReportDTO[]> = {
      success: true,
      data: reports,
      meta: { pagination, totalPendentes },
    };
    return c.json(response, 200);
  }

  static async resolveAdminReport(c: Context) {
    const supabase = c.get('supabase');
    const admin = c.get('user');
    const { id } = c.get('validParams') as { id: string };
    const payload = (c.get('validBody') as ResolveClassCycleReportPayload | undefined) ?? {};

    const service = new ClassCycleService(
      new ClassCycleRepository(supabase),
      new UserRepository(supabase)
    );

    const report = await service.resolveAdminReport(admin.id, id, payload.respostaAdmin);
    const response: ApiResponse<ClassCycleReportDTO> = {
      success: true,
      data: report,
    };
    return c.json(response, 200);
  }
}
