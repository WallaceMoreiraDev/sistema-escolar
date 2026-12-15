import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@shared/types/database.types';
import {
  PaginationMeta,
  SecurityIncidentDTO,
  ServiceCheckItemDTO,
  ServiceHealthStatus,
  StorageSummaryDTO,
  SystemDiagnosticsDTO,
} from '@shared/types';
import { ListSecurityIncidentsQuery } from '@shared/schemas/systemHealthSchema';
import { EnvConfig } from '../env';
import { isWebPushConfigured } from './pushDispatcherService';

/**
 * Serviço de diagnóstico em tempo real dos serviços críticos e consulta
 * de incidentes de segurança para o Painel do Administrador Geral.
 */
export class SystemDiagnosticsService {
  /**
   * Executa verificações ao vivo em Banco de Dados, Storage/Expurgo, IA Gemini e Web Push.
   */
  static async runDiagnostics(
    supabase: SupabaseClient<Database>,
    env: EnvConfig
  ): Promise<SystemDiagnosticsDTO> {
    const [dbCheck, geminiCheck, storageResult, webPushCheck] = await Promise.all([
      this.checkDatabase(supabase),
      this.checkGeminiAI(env.GEMINI_API_KEY),
      this.checkStorage(supabase),
      Promise.resolve(this.checkWebPush(env)),
    ]);

    const services: ServiceCheckItemDTO[] = [
      dbCheck,
      geminiCheck,
      storageResult.check,
      webPushCheck,
    ];

    let overallStatus: ServiceHealthStatus = 'operational';
    if (services.some((s) => s.status === 'unavailable')) {
      overallStatus = 'unavailable';
    } else if (services.some((s) => s.status === 'degraded')) {
      overallStatus = 'degraded';
    }

    return {
      checkedAt: new Date().toISOString(),
      overallStatus,
      services,
      storageSummary: storageResult.summary,
    };
  }

  private static async checkDatabase(
    supabase: SupabaseClient<Database>
  ): Promise<ServiceCheckItemDTO> {
    const start = Date.now();
    try {
      const { error } = await supabase.from('turmas').select('id', { count: 'exact', head: true });
      const latencyMs = Date.now() - start;

      if (error) {
        return {
          id: 'database',
          nome: 'Banco de Dados (Postgres)',
          status: 'unavailable',
          latencyMs,
          detalhe: `Falha ao consultar Postgres (${error.code || 'erro'}).`,
        };
      }

      return {
        id: 'database',
        nome: 'Banco de Dados (Postgres)',
        status: latencyMs > 1500 ? 'degraded' : 'operational',
        latencyMs,
        detalhe: 'Conexão autenticada e RLS respondendo normalmente.',
      };
    } catch {
      return {
        id: 'database',
        nome: 'Banco de Dados (Postgres)',
        status: 'unavailable',
        latencyMs: Date.now() - start,
        detalhe: 'Erro de rede ao conectar ao Supabase Postgres.',
      };
    }
  }

  private static async checkGeminiAI(apiKey?: string): Promise<ServiceCheckItemDTO> {
    if (!apiKey || apiKey.trim() === '') {
      return {
        id: 'gemini_ai',
        nome: 'IA Gemini (Moderação & Cadastro Relâmpago)',
        status: 'degraded',
        latencyMs: null,
        detalhe: 'GEMINI_API_KEY não configurada. Apenas o filtro local está ativo.',
      };
    }

    const start = Date.now();
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Responda apenas: OK' }] }],
          generationConfig: { temperature: 0.0, maxOutputTokens: 5 },
        }),
        signal: AbortSignal.timeout(5000),
      });
      const latencyMs = Date.now() - start;

      if (response.status === 429) {
        return {
          id: 'gemini_ai',
          nome: 'IA Gemini (Moderação & Cadastro Relâmpago)',
          status: 'degraded',
          latencyMs,
          detalhe: 'Cota da API Gemini atingida (HTTP 429). Filtro local segue protegendo.',
        };
      }

      if (!response.ok) {
        return {
          id: 'gemini_ai',
          nome: 'IA Gemini (Moderação & Cadastro Relâmpago)',
          status: 'unavailable',
          latencyMs,
          detalhe: `API Gemini retornou HTTP ${response.status}.`,
        };
      }

      return {
        id: 'gemini_ai',
        nome: 'IA Gemini (Moderação & Cadastro Relâmpago)',
        status: latencyMs > 3000 ? 'degraded' : 'operational',
        latencyMs,
        detalhe: 'Modelo gemini-3.5-flash-lite respondendo normalmente.',
      };
    } catch {
      return {
        id: 'gemini_ai',
        nome: 'IA Gemini (Moderação & Cadastro Relâmpago)',
        status: 'unavailable',
        latencyMs: Date.now() - start,
        detalhe: 'Timeout ou falha de conexão com a API do Google Gemini.',
      };
    }
  }

  private static async checkStorage(
    supabase: SupabaseClient<Database>
  ): Promise<{ check: ServiceCheckItemDTO; summary: StorageSummaryDTO | null }> {
    const start = Date.now();
    try {
      const { data, error } = await supabase.rpc('obter_resumo_storage_sistema');
      const latencyMs = Date.now() - start;

      if (error || !data || typeof data !== 'object' || Array.isArray(data)) {
        return {
          check: {
            id: 'storage',
            nome: 'Storage & Fila de Expurgo',
            status: 'unavailable',
            latencyMs,
            detalhe: 'Não foi possível consultar o resumo de anexos e fila de expurgo.',
          },
          summary: null,
        };
      }

      const raw = data as Record<string, unknown>;
      const summary: StorageSummaryDTO = {
        totalEventosAnexos: Number(raw.totalEventosAnexos ?? 0),
        totalEventosAnexosExpirados: Number(raw.totalEventosAnexosExpirados ?? 0),
        totalMuralAnexos: Number(raw.totalMuralAnexos ?? 0),
        filaDelecaoPendente: Number(raw.filaDelecaoPendente ?? 0),
      };

      const hasBacklog =
        summary.totalEventosAnexosExpirados > 0 || summary.filaDelecaoPendente > 0;

      return {
        check: {
          id: 'storage',
          nome: 'Storage & Fila de Expurgo',
          status: hasBacklog ? 'degraded' : 'operational',
          latencyMs,
          detalhe: hasBacklog
            ? `${summary.totalEventosAnexosExpirados} anexos expirados e ${summary.filaDelecaoPendente} na fila aguardando expurgo.`
            : `${summary.totalEventosAnexos} anexos de turma e ${summary.totalMuralAnexos} do mural sem pendências de expurgo.`,
        },
        summary,
      };
    } catch {
      return {
        check: {
          id: 'storage',
          nome: 'Storage & Fila de Expurgo',
          status: 'unavailable',
          latencyMs: Date.now() - start,
          detalhe: 'Erro ao consultar métricas de Storage.',
        },
        summary: null,
      };
    }
  }

  private static checkWebPush(env: EnvConfig): ServiceCheckItemDTO {
    const vapidOk = isWebPushConfigured(env);
    const serviceRoleOk = Boolean(env.SUPABASE_SERVICE_ROLE_KEY?.trim());

    if (!vapidOk || !serviceRoleOk) {
      return {
        id: 'web_push',
        nome: 'Web Push (VAPID) & Crons',
        status: 'degraded',
        latencyMs: 0,
        detalhe: !vapidOk
          ? 'Chaves VAPID incompletas no Worker.'
          : 'SUPABASE_SERVICE_ROLE_KEY ausente para execução de Crons.',
      };
    }

    return {
      id: 'web_push',
      nome: 'Web Push (VAPID) & Crons',
      status: 'operational',
      latencyMs: 0,
      detalhe: 'Chaves VAPID e Service Role configuradas para disparos e Crons.',
    };
  }

  /**
   * Lista os incidentes de segurança registrados (paginado 5/página, filtro opcional por tipo).
   */
  static async listIncidents(
    supabase: SupabaseClient<Database>,
    query: ListSecurityIncidentsQuery
  ): Promise<{ items: SecurityIncidentDTO[]; pagination: PaginationMeta }> {
    const from = (query.page - 1) * query.limit;
    const to = from + query.limit - 1;

    let req = supabase
      .from('logs_seguranca_sistema')
      .select('id, tipo, user_id, usuario_nome, turma_id, turma_nome, recurso, motivo, created_at', {
        count: 'exact',
      })
      .order('created_at', { ascending: false })
      .range(from, to);

    if (query.tipo) {
      req = req.eq('tipo', query.tipo);
    }

    const { data, count, error } = await req;
    if (error) {
      throw error;
    }

    const total = count ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / query.limit));

    const items: SecurityIncidentDTO[] = (data || []).map((row) => ({
      id: row.id,
      tipo: row.tipo as SecurityIncidentDTO['tipo'],
      userId: row.user_id,
      usuarioNome: row.usuario_nome,
      turmaId: row.turma_id,
      turmaNome: row.turma_nome,
      recurso: row.recurso,
      motivo: row.motivo,
      createdAt: row.created_at,
    }));

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  }
}
