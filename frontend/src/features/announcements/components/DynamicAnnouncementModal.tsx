import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  Info,
  Megaphone,
  X,
} from 'lucide-react';
import type { AnnouncementStyle } from '@shared/types';
import {
  useActiveAnnouncements,
  useDismissAnnouncement,
} from '../hooks/useActiveAnnouncements';
import { isSafeUrl } from '@/utils/urlSecurity';

interface DynamicAnnouncementModalProps {
  /** Impede empilhamento caso outro modal global (ex: Boas-Vindas, Perfil, Novidades) esteja aberto. */
  isBlockedByOtherModal: boolean;
}

const MODAL_STYLE_MAP: Record<
  AnnouncementStyle,
  {
    topBarClass: string;
    iconWrapperClass: string;
    buttonClass: string;
    Icon: typeof Info;
  }
> = {
  info: {
    topBarClass: 'bg-blue-500',
    iconWrapperClass: 'bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300',
    buttonClass: 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20',
    Icon: Info,
  },
  destaque: {
    topBarClass: 'bg-primary',
    iconWrapperClass: 'bg-primary/15 dark:bg-primary/25 text-primary',
    buttonClass: 'bg-primary hover:bg-primary/90 text-white shadow-primary/20',
    Icon: Megaphone,
  },
  alerta: {
    topBarClass: 'bg-amber-500',
    iconWrapperClass: 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300',
    buttonClass: 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/20',
    Icon: AlertTriangle,
  },
};

function isInternalAppRoute(url: string): boolean {
  return url.startsWith('/app/') && !url.includes('//');
}

function isSafeHttpsUrl(url: string): boolean {
  return url.startsWith('https://') && isSafeUrl(url);
}

/**
 * Renderiza o modal dinâmico ativo (`modal` de `GET /api/comunicados-ativos`) via Portal,
 * respeitando a prioridade sobre outros modais globais da plataforma.
 */
export function DynamicAnnouncementModal({
  isBlockedByOtherModal,
}: DynamicAnnouncementModalProps) {
  const navigate = useNavigate();
  const { data: response } = useActiveAnnouncements();
  const dismissMutation = useDismissAnnouncement();

  const modal = response?.data?.modal ?? null;
  const shouldShow = Boolean(modal) && !isBlockedByOtherModal;

  useEffect(() => {
    if (!shouldShow || !modal || !modal.dispensavel) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dismissMutation.mutate(modal.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shouldShow, modal, dismissMutation]);

  if (!shouldShow || !modal) return null;

  const cfg = MODAL_STYLE_MAP[modal.estilo] ?? MODAL_STYLE_MAP.info;
  const { Icon } = cfg;

  const handleDismiss = () => {
    if (!modal.dispensavel) return;
    dismissMutation.mutate(modal.id);
  };

  const renderActionButton = () => {
    if (!modal.ctaLabel || !modal.ctaUrl) return null;

    const ctaUrl = modal.ctaUrl.trim();
    if (isInternalAppRoute(ctaUrl)) {
      return (
        <button
          type="button"
          onClick={() => {
            if (modal.dispensavel) {
              dismissMutation.mutate(modal.id);
            }
            navigate(ctaUrl);
          }}
          className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer ${cfg.buttonClass}`}
        >
          <span>{modal.ctaLabel}</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      );
    }

    if (isSafeHttpsUrl(ctaUrl)) {
      return (
        <a
          href={ctaUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            if (modal.dispensavel) {
              dismissMutation.mutate(modal.id);
            }
          }}
          className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 ${cfg.buttonClass}`}
        >
          <span>{modal.ctaLabel}</span>
          <ExternalLink className="w-4 h-4 shrink-0" />
        </a>
      );
    }

    return null;
  };

  const actionButton = renderActionButton();

  return createPortal(
    <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4 overflow-hidden">
      <div
        className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={modal.dispensavel ? handleDismiss : undefined}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dynamic-announcement-modal-title"
        className="glass-panel relative w-full max-w-lg max-h-[90vh] flex flex-col bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-700/60 rounded-3xl shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`h-1.5 w-full ${cfg.topBarClass}`} />

        <div className="p-6 pb-4 flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${cfg.iconWrapperClass}`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <h2
              id="dynamic-announcement-modal-title"
              className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-snug pt-1"
            >
              {modal.titulo}
            </h2>
          </div>

          {modal.dispensavel && (
            <button
              type="button"
              onClick={handleDismiss}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
              aria-label="Fechar comunicado"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line font-medium">
            {modal.mensagem}
          </p>
        </div>

        {(modal.dispensavel || actionButton) && (
          <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-end gap-3 bg-slate-50/60 dark:bg-slate-900/90">
            {modal.dispensavel && (
              <button
                type="button"
                onClick={handleDismiss}
                className={`px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all active:scale-95 cursor-pointer ${
                  actionButton
                    ? 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    : 'w-full sm:w-auto bg-primary hover:bg-primary/90 text-white shadow-md shadow-primary/20'
                }`}
              >
                Entendi
              </button>
            )}
            {actionButton}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
