import { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Zap, Sparkles, Loader2, AlertTriangle } from 'lucide-react';
import { ExtractedEventDraftDTO } from '@shared/types';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { eventApi } from '../api/eventApi';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';

interface QuickEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExtracted: (draft: ExtractedEventDraftDTO) => void;
}

const MAX_CHARS = 2000;

/**
 * Modal de Cadastro Relâmpago: permite digitar anotações rápidas de sala de aula
 * ou colar mensagens de Teams/WhatsApp para estruturar um rascunho com IA antes de salvar.
 */
export function QuickEventModal({ isOpen, onClose, onExtracted }: QuickEventModalProps) {
  const { session } = useAuth();
  const [texto, setTexto] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    if (isExtracting) return;
    setErrorMessage(null);
    onClose();
  };

  const handleExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmed = texto.trim();
    if (trimmed.length < 5) {
      setErrorMessage('Descreva a atividade com pelo menos 5 caracteres.');
      return;
    }

    if (!session?.access_token) {
      setErrorMessage('Sessão expirada. Entre novamente para usar o Cadastro Relâmpago.');
      return;
    }

    setIsExtracting(true);
    try {
      const timeZone =
        Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo';
      const response = await eventApi.extractFromText(session.access_token, {
        texto: trimmed,
        referenceNowIso: new Date().toISOString(),
        timeZone,
      });

      setTexto('');
      setErrorMessage(null);
      onExtracted(response.data);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(getErrorMessage(err.code, err.message));
      } else {
        setErrorMessage('Não foi possível estruturar o texto. Tente novamente.');
      }
    } finally {
      setIsExtracting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="glass-panel w-full max-w-lg rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-200/70 dark:border-slate-700/70 animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-foreground">
                Cadastro Relâmpago
              </h3>
              <p className="text-xs text-muted-foreground font-medium">
                Digite rápido o que foi passado na sala ou cole um aviso do Teams/WhatsApp.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isExtracting}
            aria-label="Fechar modal"
            className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleExtract} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="quick-event-text"
                className="text-xs font-bold uppercase tracking-wider text-muted-foreground"
              >
                Texto da atividade ou aviso
              </label>
              <span className="text-[11px] font-semibold text-muted-foreground">
                {texto.length}/{MAX_CHARS}
              </span>
            </div>

            <textarea
              id="quick-event-text"
              rows={5}
              maxLength={MAX_CHARS}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              disabled={isExtracting}
              placeholder="Ex: Prova de História sexta às 14h sobre Era Vargas e Guerra Fria, vale 4 pontos"
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none transition-all disabled:opacity-60"
            />
          </div>

          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={isExtracting}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground font-bold text-xs transition-all disabled:opacity-50"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isExtracting || texto.trim().length < 5}
              className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs shadow-sm shadow-primary/20 flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
            >
              {isExtracting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Estruturando com IA...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Estruturar e revisar</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
