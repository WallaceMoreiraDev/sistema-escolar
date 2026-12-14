import { useState } from 'react';
import { Calendar, Plus, Zap, Share2, Check, Loader2, AlertCircle } from 'lucide-react';
import { EventForm } from './EventForm';
import { EventList } from './EventList';
import { QuickEventModal } from './QuickEventModal';
import { EventDTO, ExtractedEventDraftDTO } from '@shared/types';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { eventApi } from '../api/eventApi';
import { formatWeeklySummaryForWhatsApp } from '../utils/weeklySummaryFormatter';

interface EventManagementSectionProps {
  turmaId?: string;
  turmaNome?: string;
}

export function EventManagementSection({
  turmaId,
  turmaNome,
}: EventManagementSectionProps = {}) {
  const { session } = useAuth();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isQuickModalOpen, setIsQuickModalOpen] = useState(false);
  const [eventToEdit, setEventToEdit] = useState<EventDTO | null>(null);
  const [initialDraft, setInitialDraft] = useState<ExtractedEventDraftDTO | null>(null);

  const [isCopyingSummary, setIsCopyingSummary] = useState(false);
  const [summaryFeedback, setSummaryFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  const handleOpenNew = () => {
    setEventToEdit(null);
    setInitialDraft(null);
    setIsFormOpen(true);
  };

  const handleOpenQuick = () => {
    setSummaryFeedback(null);
    setIsQuickModalOpen(true);
  };

  const handleDraftExtracted = (draft: ExtractedEventDraftDTO) => {
    setIsQuickModalOpen(false);
    setEventToEdit(null);
    setInitialDraft(draft);
    setIsFormOpen(true);
  };

  const handleEdit = (event: EventDTO) => {
    setInitialDraft(null);
    setEventToEdit(event);
    setIsFormOpen(true);
  };

  const handleCopyWeeklySummary = async () => {
    if (!session?.access_token || isCopyingSummary) return;

    setSummaryFeedback(null);
    setIsCopyingSummary(true);
    try {
      const now = new Date();
      const startDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        0,
        0,
        0,
        0
      ).toISOString();
      const endDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 7,
        23,
        59,
        59,
        999
      ).toISOString();

      const res = await eventApi.listEvents(session.access_token, {
        startDate,
        endDate,
        turmaId,
      });

      const events = res.data || [];
      if (events.length === 0) {
        setSummaryFeedback({
          type: 'info',
          message: 'Nenhuma atividade prevista para os próximos 7 dias.',
        });
        return;
      }

      const summaryText = formatWeeklySummaryForWhatsApp(events, turmaNome);
      await navigator.clipboard.writeText(summaryText);

      setSummaryFeedback({
        type: 'success',
        message: `Resumo com ${events.length} ${events.length === 1 ? 'atividade copiado' : 'atividades copiadas'} para o WhatsApp.`,
      });
      window.setTimeout(() => {
        setSummaryFeedback((prev) => (prev?.type === 'success' ? null : prev));
      }, 4000);
    } catch {
      setSummaryFeedback({
        type: 'error',
        message: 'Não foi possível copiar o resumo da semana. Tente novamente.',
      });
    } finally {
      setIsCopyingSummary(false);
    }
  };

  return (
    <section className="pt-8 mt-8 border-t border-slate-200 dark:border-slate-800">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Gestão de Eventos
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyWeeklySummary}
            disabled={isCopyingSummary}
            className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-bold text-xs flex items-center gap-2 transition-all active:scale-95 shadow-sm disabled:opacity-60"
          >
            {isCopyingSummary ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : summaryFeedback?.type === 'success' ? (
              <Check className="w-4 h-4 text-emerald-500" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
            <span>Resumo WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleOpenQuick}
            className="px-4 py-2.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 font-bold text-xs flex items-center gap-2 transition-all active:scale-95"
          >
            <Zap className="w-4 h-4" />
            <span>Cadastro Relâmpago</span>
          </button>

          <button
            type="button"
            onClick={handleOpenNew}
            className="px-5 py-2.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 rounded-xl font-bold text-xs flex items-center gap-2 transition-all active:scale-95 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Evento</span>
          </button>
        </div>
      </div>

      {summaryFeedback && (
        <div
          className={`mb-5 p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2.5 animate-in fade-in slide-in-from-top-2 duration-200 ${
            summaryFeedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300'
              : summaryFeedback.type === 'info'
                ? 'bg-slate-100 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300'
          }`}
        >
          {summaryFeedback.type === 'success' ? (
            <Check className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{summaryFeedback.message}</span>
        </div>
      )}

      <div className="space-y-8">
        <QuickEventModal
          isOpen={isQuickModalOpen}
          onClose={() => setIsQuickModalOpen(false)}
          onExtracted={handleDraftExtracted}
        />
        <EventForm
          isOpen={isFormOpen}
          onClose={() => {
            setIsFormOpen(false);
            setInitialDraft(null);
          }}
          eventToEdit={eventToEdit}
          initialDraft={initialDraft}
          turmaId={turmaId}
        />
        <EventList onEdit={handleEdit} turmaId={turmaId} />
      </div>
    </section>
  );
}
