import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export type SaveFeedbackStatus = 'idle' | 'success' | 'error';

interface SaveActionFooterProps {
  isDirty: boolean;
  isSaving: boolean;
  status: SaveFeedbackStatus;
  feedbackMessage?: string | null;
  submitLabel?: string;
  savingLabel?: string;
  dirtyHint?: string;
  sticky?: boolean;
  onSaveClick?: () => void;
}

/**
 * Barra reutilizável de rodapé e feedback de salvamento (STYLEGUIDE.md Seção 3).
 * Implementa os 4 estados obrigatórios:
 * - `idle` + `isDirty` (aviso sutil de alterações não salvas)
 * - `saving` (botão desabilitado + spinner Lucide)
 * - `success` (check verde + mensagem inline ao lado do botão)
 * - `error` (mensagem inline amigável sem limpar o formulário)
 */
export function SaveActionFooter({
  isDirty,
  isSaving,
  status,
  feedbackMessage,
  submitLabel = 'Salvar alterações',
  savingLabel = 'Salvando...',
  dirtyHint = 'Alterações não salvas',
  sticky = true,
  onSaveClick,
}: SaveActionFooterProps) {
  return (
    <div
      className={`${
        sticky
          ? 'sticky bottom-0 z-20 glass-panel rounded-2xl px-4 py-3 mt-4 border border-border/80'
          : 'pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Indicador de estado à esquerda */}
        <div className="min-h-[20px] flex items-center gap-2 text-xs font-semibold">
          {isSaving ? (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary shrink-0" />
              <span>{savingLabel}</span>
            </span>
          ) : status === 'error' && feedbackMessage ? (
            <span
              role="alert"
              className="inline-flex items-center gap-1.5 text-destructive font-semibold"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{feedbackMessage}</span>
            </span>
          ) : status === 'success' && feedbackMessage ? (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-bold animate-in fade-in duration-200"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedbackMessage}</span>
            </span>
          ) : isDirty ? (
            <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
              <span>{dirtyHint}</span>
            </span>
          ) : (
            <span className="text-muted-foreground/80 font-medium">
              Tudo sincronizado.
            </span>
          )}
        </div>

        {/* Botão de ação principal */}
        <button
          type={onSaveClick ? 'button' : 'submit'}
          onClick={onSaveClick}
          disabled={isSaving || !isDirty}
          title={!isDirty ? 'Nenhuma alteração pendente para salvar' : undefined}
          className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-sm shadow-primary/20 inline-flex items-center justify-center gap-2 transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:pointer-events-none cursor-pointer shrink-0"
        >
          {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{isSaving ? savingLabel : submitLabel}</span>
        </button>
      </div>
    </div>
  );
}
