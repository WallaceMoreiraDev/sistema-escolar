import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BellRing,
  CheckCircle2,
  Loader2,
  Moon,
  Paperclip,
  Smartphone,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { usePushNotifications } from '@/features/notifications/hooks/usePushNotifications';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { PWAInstallGuideModal } from '@/components/ui/PWAInstallGuideModal';

interface WhatsNewModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Modal de Novidades da Versão ("Novidades do Prumo").
 * Apresenta as principais evoluções da v2.0 com ações interativas inline para
 * ativar Web Push, alternar tema Claro/Escuro/Sistema e abrir guia de instalação PWA.
 */
export function WhatsNewModal({ isOpen, onClose }: WhatsNewModalProps) {
  const isOnline = useOnlineStatus();
  const {
    status: pushStatus,
    isConfigLoading,
    isToggling,
    actionError,
    enablePush,
  } = usePushNotifications();

  const [installGuideState, setInstallGuideState] = useState<{
    isOpen: boolean;
    contextHint?: string;
  }>({ isOpen: false });

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !installGuideState.isOpen) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, installGuideState.isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      {createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 overflow-hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={onClose}
          />

          {/* Container do Modal */}
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="whats-new-title"
            className="glass-panel relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-700/60 rounded-3xl shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho Fixo */}
            <div className="flex-none p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-4 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent relative">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-primary/10 dark:bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/20 dark:border-primary/30 shadow-inner">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-primary/10 dark:bg-primary/20 text-primary border border-primary/20 dark:border-primary/30 mb-1.5">
                    Novidades • v2.0
                  </span>
                  <h2
                    id="whats-new-title"
                    className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100 leading-tight"
                  >
                    O Prumo ficou ainda melhor
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    Confira o que chegou para facilitar a sua rotina escolar.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 transition-colors shrink-0 cursor-pointer"
                aria-label="Fechar novidades"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Conteúdo Rolável */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Card 1: Notificações no Celular */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex flex-col justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-primary/10 dark:bg-primary/15 text-primary flex items-center justify-center shrink-0">
                      <BellRing className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        Notificações no Celular
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        Receba alertas de novas provas, tarefas, avisos do mural e lembrete na véspera (19h).
                      </p>
                    </div>
                  </div>

                  {/* Ação dinâmica de Push */}
                  <div className="pt-1">
                    {isConfigLoading ? (
                      <div className="h-8 w-36 rounded-xl bg-slate-200/80 dark:bg-slate-700/70 animate-pulse" />
                    ) : pushStatus === 'active' ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Já ativo neste aparelho</span>
                      </span>
                    ) : pushStatus === 'ready' ? (
                      <button
                        type="button"
                        onClick={() => void enablePush()}
                        disabled={isToggling || !isOnline}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-sm shadow-primary/20 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                      >
                        {isToggling ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <BellRing className="w-3.5 h-3.5" />
                        )}
                        <span>{isToggling ? 'Ativando...' : 'Ativar agora'}</span>
                      </button>
                    ) : pushStatus === 'ios-needs-pwa' || pushStatus === 'in-app-browser' ? (
                      <button
                        type="button"
                        onClick={() =>
                          setInstallGuideState({
                            isOpen: true,
                            contextHint:
                              'Passo 1: instale o Prumo na tela inicial seguindo as instruções abaixo. Passo 2: abra o app pelo ícone criado e ative as notificações.',
                          })
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
                      >
                        <Smartphone className="w-3.5 h-3.5 text-primary shrink-0" />
                        <span>Ver como instalar (2 passos)</span>
                      </button>
                    ) : null}

                    {actionError && (
                      <p className="mt-2 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                        {actionError}
                      </p>
                    )}
                  </div>
                </div>

                {/* Card 2: Modo Escuro */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex flex-col justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/10 dark:bg-indigo-400/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <Moon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        Modo Escuro
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        Tema Claro, Escuro ou automático conforme o sistema do seu aparelho.
                      </p>
                    </div>
                  </div>

                  {/* Seletor interativo imediato */}
                  <div className="pt-1">
                    <ThemeToggle variant="segmented" />
                  </div>
                </div>

                {/* Card 3: Funciona Sem Internet */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 dark:bg-amber-400/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <WifiOff className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                      Funciona Sem Internet
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      Agenda, avisos e fotos já abertas continuam acessíveis mesmo sem sinal na escola.
                    </p>
                  </div>
                </div>

                {/* Card 4: Anexos e Downloads Melhorados */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 dark:bg-emerald-400/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Paperclip className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                      Anexos e Downloads Melhorados
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      Envio com arrastar e soltar, suporte a Word/PowerPoint/ZIP/PDF/Imagens, download direto corrigido e campo opcional &quot;Passada em&quot; nas atividades.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Rodapé Fixo */}
            <div className="flex-none p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 flex justify-end bg-slate-50/60 dark:bg-slate-900/90">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-6 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-md shadow-primary/20 transition-all active:scale-95 text-xs sm:text-sm cursor-pointer"
              >
                Começar a usar
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      <PWAInstallGuideModal
        isOpen={installGuideState.isOpen}
        onClose={() => setInstallGuideState({ isOpen: false })}
        contextHint={installGuideState.contextHint}
      />
    </>
  );
}
