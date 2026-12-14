import { useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  Bell,
  CalendarClock,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Megaphone,
  Settings,
  Sparkles,
} from 'lucide-react';
import type { InboxNotificationDTO, InboxNotificationType } from '@shared/types';
import { useNotificationInbox } from './hooks/useNotificationInbox';

interface AppOutletContext {
  openPushSettings?: () => void;
}

function formatRelativeNotificationTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.floor(diffMs / 60_000);

  if (diffMinutes < 1) return 'Agora';
  if (diffMinutes < 60) return `há ${diffMinutes} min`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `há ${diffHours}h`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Ontem';
  if (diffDays < 7) return `há ${diffDays} dias`;

  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function getNotificationIcon(tipo: InboxNotificationType) {
  switch (tipo) {
    case 'NOVA_ATIVIDADE':
      return <CalendarClock className="w-5 h-5 text-primary" />;
    case 'AVISO_GERAL':
      return <Megaphone className="w-5 h-5 text-amber-500" />;
    case 'LEMBRETE_VESPERA':
      return <Clock className="w-5 h-5 text-orange-500" />;
    default:
      return <Sparkles className="w-5 h-5 text-primary" />;
  }
}

function getNotificationTypeLabel(tipo: InboxNotificationType): string {
  switch (tipo) {
    case 'NOVA_ATIVIDADE':
      return 'Atividade';
    case 'AVISO_GERAL':
      return 'Mural Geral';
    case 'LEMBRETE_VESPERA':
      return 'Lembrete';
    default:
      return 'Sistema';
  }
}

/**
 * Página dedicada do Inbox / Histórico de Notificações In-App (retenção de 30 dias, 5 itens/página).
 * Independente da ativação de Web Push; oferece atalho para configurar alertas fora do app.
 */
export function NotificationsPage() {
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const outletContext = useOutletContext<AppOutletContext | null>();

  const {
    items,
    unreadCount,
    pagination,
    isLoading,
    markAsRead,
    markAllAsRead,
    isMarkingAll,
  } = useNotificationInbox(page);

  const handleNotificationClick = (item: InboxNotificationDTO) => {
    if (!item.lidaEm) {
      markAsRead(item.id);
    }
    if (item.urlDestino && item.urlDestino.startsWith('/app/')) {
      navigate(item.urlDestino);
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Cabeçalho */}
      <header className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Bell className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
                Notificações
              </h1>
              {unreadCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-primary text-primary-foreground shadow-sm shadow-primary/20">
                  {unreadCount} {unreadCount === 1 ? 'nova' : 'novas'}
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground font-medium mt-1">
              Histórico dos últimos 30 dias — atividades, lembretes e comunicados do mural.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              disabled={isMarkingAll}
              className="px-3.5 py-2 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Marcar todas como lidas</span>
            </button>
          )}

          {outletContext?.openPushSettings && (
            <button
              type="button"
              onClick={outletContext.openPushSettings}
              className="px-3.5 py-2 rounded-xl bg-white/80 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-foreground text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 shadow-sm cursor-pointer"
            >
              <Settings className="w-4 h-4 text-muted-foreground" />
              <span>Alertas fora do app</span>
            </button>
          )}
        </div>
      </header>

      {/* Lista de Notificações */}
      <div className="space-y-3">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="glass-card p-5 rounded-2xl animate-pulse flex items-start gap-4"
            >
              <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-800 shrink-0" />
              <div className="flex-1 space-y-2.5">
                <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-full rounded bg-slate-200/70 dark:bg-slate-800/70" />
                <div className="h-3 w-1/3 rounded bg-slate-200/50 dark:bg-slate-800/50" />
              </div>
            </div>
          ))
        ) : items.length === 0 ? (
          <div className="glass-card p-10 rounded-3xl text-center flex flex-col items-center">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800/80 text-muted-foreground flex items-center justify-center mb-4">
              <Bell className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-foreground">
              Nenhuma notificação nos últimos 30 dias
            </h2>
            <p className="text-sm text-muted-foreground mt-1.5 max-w-md">
              Quando novas atividades, avisos do mural ou lembretes forem publicados, você poderá acompanhá-los aqui.
            </p>
          </div>
        ) : (
          items.map((item) => {
            const isUnread = !item.lidaEm;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNotificationClick(item)}
                className={`glass-card w-full text-left p-4 sm:p-5 rounded-2xl border transition-all flex items-start gap-4 cursor-pointer ${
                  isUnread
                    ? 'bg-primary/[0.06] dark:bg-primary/[0.10] border-primary/25 hover:bg-primary/[0.09]'
                    : 'border-slate-200/70 dark:border-slate-800/80'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                  {getNotificationIcon(item.tipo)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-muted-foreground shrink-0">
                        {getNotificationTypeLabel(item.tipo)}
                      </span>
                      <h2
                        className={`text-sm sm:text-base truncate ${
                          isUnread
                            ? 'font-extrabold text-foreground'
                            : 'font-semibold text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {item.titulo}
                      </h2>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-medium text-muted-foreground">
                        {formatRelativeNotificationTime(item.createdAt)}
                      </span>
                      {isUnread && (
                        <span
                          className="w-2.5 h-2.5 rounded-full bg-primary shrink-0 shadow-sm shadow-primary/40"
                          aria-label="Não lida"
                        />
                      )}
                    </div>
                  </div>

                  <p
                    className={`text-xs sm:text-sm mt-1.5 leading-relaxed ${
                      isUnread
                        ? 'text-slate-700 dark:text-slate-200 font-medium'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {item.mensagem}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Paginação (5 itens/página) */}
      {pagination.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between gap-3 px-2">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="px-4 py-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700/80 text-xs font-bold text-foreground hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Anterior</span>
          </button>

          <span className="text-xs font-semibold text-muted-foreground">
            Página {pagination.page} de {pagination.totalPages}
          </span>

          <button
            type="button"
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page >= pagination.totalPages}
            className="px-4 py-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700/80 text-xs font-bold text-foreground hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <span>Próxima</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
