import { Context } from 'hono';
import { EventRepository } from '../repositories/eventRepository';
import { UserRepository } from '../repositories/userRepository';
import { EventService } from '../services/eventService';
import { EventExtractionService } from '../services/eventExtractionService';
import { ModerationService } from '../services/moderationService';
import { PushDispatcherService } from '../services/pushDispatcherService';
import { validateEnv } from '../env';
import {
  EventDTOConverter,
  EventAttachmentDTOConverter,
} from '../dtos/eventDto';
import {
  ApiResponse,
  AttachmentDownloadResponseDTO,
  EventDTO,
  EventAttachmentDTO,
  CreateEventPayload,
  UpdateEventPayload,
  ExtractedEventDraftDTO,
} from '@shared/types';
import {
  ListEventsQuery,
  ListAdminEventsQuery,
  EventIdParam,
  AttachmentParam,
  ExtractEventTextInput,
} from '@shared/schemas/eventSchema';
import { AttachmentDownloadQuery } from '@shared/schemas/attachmentSchema';
import { ClassIdQuery } from '@shared/schemas/linkSchema';
import { isExtensionCompatibleWithMime } from '@shared/constants/attachments';
import { assertSafeMultipartContentLength } from '../utils/fileSecurity';
import { AppError } from '../utils/AppError';

export class EventController {
  /**
   * GET /api/turmas/eventos
   * Lista cronologicamente os eventos de turma no período solicitado (teto de 45 dias).
   */
  static async list(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const query = c.get('validQuery') as ListEventsQuery;

    const eventRepo = new EventRepository(supabase);
    const userRepo = new UserRepository(supabase);
    const service = new EventService(eventRepo, userRepo);

    const rawEvents = await service.listEvents(user.id, query);
    const dtos = EventDTOConverter.toDTOList(rawEvents);

    const response: ApiResponse<EventDTO[]> = {
      success: true,
      data: dtos,
    };

    return c.json(response, 200);
  }

  /**
   * GET /api/turmas/eventos/gestao
   * Lista paginada de todos os eventos da turma para gestão de líderes e administradores.
   */
  static async listAdmin(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const query = c.get('validQuery') as ListAdminEventsQuery;

    const eventRepo = new EventRepository(supabase);
    const userRepo = new UserRepository(supabase);
    const service = new EventService(eventRepo, userRepo);

    const result = await service.listAdminEvents(user.id, query);
    const dtos = EventDTOConverter.toDTOList(result.events);

    const response: ApiResponse<EventDTO[]> = {
      success: true,
      data: dtos,
      meta: {
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: result.totalPages,
        },
      },
    };

    return c.json(response, 200);
  }

  /**
   * GET /api/turmas/eventos/:id
   * Consulta os dados completos de um evento individual por ID.
   */
  static async getById(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const { id } = c.get('validParams') as EventIdParam;

    const eventRepo = new EventRepository(supabase);
    const userRepo = new UserRepository(supabase);
    const service = new EventService(eventRepo, userRepo);

    const rawEvent = await service.getEventById(user.id, id);
    const dto = EventDTOConverter.toDTO(rawEvent);

    const response: ApiResponse<EventDTO> = {
      success: true,
      data: dto,
    };

    return c.json(response, 200);
  }

  /**
   * POST /api/turmas/eventos
   * Cria um novo evento para a turma do líder/admin autenticado.
   */
  static async create(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const body = c.get('validBody') as CreateEventPayload;
    const query = (c.get('validQuery') ?? c.req.query()) as ClassIdQuery;

    const env = validateEnv(c.env);
    const moderation = new ModerationService(env.GEMINI_API_KEY);
    const eventRepo = new EventRepository(supabase);
    const userRepo = new UserRepository(supabase);
    const service = new EventService(eventRepo, userRepo, moderation);

    const rawEvent = await service.createEvent(user.id, body, query.turmaId);
    const dto = EventDTOConverter.toDTO(rawEvent);

    // Disparo assíncrono não-bloqueante de Web Push (jamais pode impactar a criação do evento)
    const dispatcher = PushDispatcherService.fromEnv(env);
    if (dispatcher) {
      const dispatchTask = dispatcher
        .dispatchNewEventNotification(
          {
            id: rawEvent.id,
            turma_id: rawEvent.turma_id,
            materia: rawEvent.materia,
            categoria: rawEvent.categoria,
            data_hora_limite: rawEvent.data_hora_limite,
            descricao: rawEvent.descricao,
            grupo_destinatario: rawEvent.grupo_destinatario,
          },
          user.id
        )
        .then((stats) => {
          console.info(
            JSON.stringify({
              event: 'push_new_event_dispatched',
              sentCount: stats.sentCount,
              expiredRemovedCount: stats.expiredRemovedCount,
              failedCount: stats.failedCount,
            })
          );
        })
        .catch((error) => {
          console.error(
            JSON.stringify({
              event: 'push_new_event_failed',
              errorName: error instanceof Error ? error.name : 'UnknownError',
            })
          );
        });

      try {
        c.executionCtx.waitUntil(dispatchTask);
      } catch {
        void dispatchTask;
      }
    }

    const response: ApiResponse<EventDTO> = {
      success: true,
      data: dto,
    };

    return c.json(response, 201);
  }

  /**
   * PUT /api/turmas/eventos/:id
   * Atualiza parcialmente os dados de um evento da turma.
   */
  static async update(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const { id } = c.get('validParams') as EventIdParam;
    const body = c.get('validBody') as UpdateEventPayload;

    const env = validateEnv(c.env);
    const moderation = new ModerationService(env.GEMINI_API_KEY);
    const eventRepo = new EventRepository(supabase);
    const userRepo = new UserRepository(supabase);
    const service = new EventService(eventRepo, userRepo, moderation);

    const updatedRaw = await service.updateEvent(user.id, id, body);
    const dto = EventDTOConverter.toDTO(updatedRaw);

    const response: ApiResponse<EventDTO> = {
      success: true,
      data: dto,
    };

    return c.json(response, 200);
  }

  /**
   * DELETE /api/turmas/eventos/:id
   * Exclui permanentemente um evento da turma e seus anexos no Storage.
   */
  static async delete(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const { id } = c.get('validParams') as EventIdParam;

    const eventRepo = new EventRepository(supabase);
    const userRepo = new UserRepository(supabase);
    const service = new EventService(eventRepo, userRepo);

    await service.deleteEvent(user.id, id);

    const response: ApiResponse<{ message: string }> = {
      success: true,
      data: {
        message: 'Evento removido com sucesso.',
      },
    };

    return c.json(response, 200);
  }

  /**
   * POST /api/turmas/eventos/:id/toggle-conclusao
   * Alterna o status de conclusão individual da atividade para o aluno autenticado.
   */
  static async toggleConclusao(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const { id } = c.get('validParams') as EventIdParam;

    const eventRepo = new EventRepository(supabase);
    const userRepo = new UserRepository(supabase);
    const service = new EventService(eventRepo, userRepo);

    const result = await service.toggleConclusao(user.id, id);

    const response: ApiResponse<{ concluida: boolean }> = {
      success: true,
      data: result,
    };

    return c.json(response, 200);
  }

  /**
   * POST /api/turmas/eventos/:id/anexos
   * Upload de anexo físico via multipart/form-data (máx 5 MB individual e cumulativo).
   */
  static async uploadAttachment(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const { id } = c.get('validParams') as EventIdParam;

    // 1. Checagem prévia do cabeçalho Content-Length antes de ler o corpo na RAM (Prevenção contra OOM)
    assertSafeMultipartContentLength(c.req.header('content-length'));

    const formData = await c.req.formData();
    const file = formData.get('file') || formData.get('anexo');

    if (!file || typeof file === 'string' || !(file instanceof File)) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'Nenhum arquivo válido enviado. Utilize o campo "file" em multipart/form-data.'
      );
    }

    // 2. Pré-validação rápida de MIME e extensão antes de alocar o ArrayBuffer em memória
    if (!isExtensionCompatibleWithMime(file.name, file.type)) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'Extensão de arquivo incompatível com o tipo de conteúdo declarado.'
      );
    }

    const eventRepo = new EventRepository(supabase);
    const userRepo = new UserRepository(supabase);
    const service = new EventService(eventRepo, userRepo);

    const arrayBuffer = await file.arrayBuffer();
    const rawAttachment = await service.uploadAttachment(user.id, id, {
      name: file.name,
      size: file.size,
      type: file.type,
      data: arrayBuffer,
    });

    const dto = EventAttachmentDTOConverter.toDTO(rawAttachment);

    const response: ApiResponse<EventAttachmentDTO> = {
      success: true,
      data: dto,
    };

    return c.json(response, 201);
  }

  /**
   * DELETE /api/turmas/eventos/:id/anexos/:anexoId
   * Exclui um anexo individual do evento.
   */
  static async deleteAttachment(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const { id, anexoId } = c.get('validParams') as AttachmentParam;

    const eventRepo = new EventRepository(supabase);
    const userRepo = new UserRepository(supabase);
    const service = new EventService(eventRepo, userRepo);

    await service.deleteAttachment(user.id, id, anexoId);

    const response: ApiResponse<{ message: string }> = {
      success: true,
      data: {
        message: 'Anexo excluído com sucesso.',
      },
    };

    return c.json(response, 200);
  }

  /**
   * GET /api/turmas/eventos/:id/anexos/:anexoId/download
   * Gera URLs assinadas temporárias (1h) para visualização inline e download forçado do anexo.
   */
  static async getAttachmentDownloadUrl(c: Context) {
    const supabase = c.get('supabase');
    const user = c.get('user');
    const { id, anexoId } = c.get('validParams') as AttachmentParam;
    const query = (c.get('validQuery') as AttachmentDownloadQuery) || { disposition: 'inline' };

    const eventRepo = new EventRepository(supabase);
    const userRepo = new UserRepository(supabase);
    const service = new EventService(eventRepo, userRepo);

    const downloadData = await service.getAttachmentDownloadUrl(
      user.id,
      id,
      anexoId,
      query.disposition
    );

    const response: ApiResponse<AttachmentDownloadResponseDTO> = {
      success: true,
      data: downloadData,
    };

    return c.json(response, 200);
  }

  /**
   * POST /api/turmas/eventos/extrair-texto
   * Estrutura texto livre (lousa, ditado, Teams/WhatsApp) em rascunho de evento via Gemini.
   */
  static async extractFromText(c: Context) {
    const body = c.get('validBody') as ExtractEventTextInput;
    const env = validateEnv(c.env);

    const extractionService = new EventExtractionService(env.GEMINI_API_KEY);
    const draft = await extractionService.extractFromText(body);

    const response: ApiResponse<ExtractedEventDraftDTO> = {
      success: true,
      data: draft,
    };

    return c.json(response, 200);
  }
}
