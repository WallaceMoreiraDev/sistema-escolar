import { Database } from '@shared/types/database.types';
import { NotificationPreferencesDTO } from '@shared/types/notification.types';

export type RawNotificationPreferences =
  Database['public']['Tables']['notificacao_preferencias']['Row'];

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferencesDTO = {
  novasAtividades: true,
  avisosGerais: true,
  lembretesVespera: true,
  votacoes: true,
  oportunidades: false,
  updatedAt: null,
};

/**
 * Data Transfer Object Mapper para Preferências de Notificação (GEMINI.md Seção 2 e Seção 4).
 * Converte colunas snake_case do banco para camelCase na API HTTP.
 */
export class NotificationPreferencesDTOConverter {
  static toDTO(raw: RawNotificationPreferences | null): NotificationPreferencesDTO {
    if (!raw) {
      return { ...DEFAULT_NOTIFICATION_PREFERENCES };
    }

    return {
      novasAtividades: raw.novas_atividades,
      avisosGerais: raw.avisos_gerais,
      lembretesVespera: raw.lembretes_vespera,
      votacoes: raw.votacoes,
      oportunidades: raw.oportunidades,
      updatedAt: raw.updated_at ?? null,
    };
  }
}
