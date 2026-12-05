import { useState } from 'react';
import { BellRing, CheckCircle2, Download, Loader2, Smartphone, X } from 'lucide-react';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { PWAInstallGuideModal } from '@/components/ui/PWAInstallGuideModal';
import { usePushNotifications } from '../hooks/usePushNotifications';

/**
 * Banner inteligente único para o Dashboard.
 * Garante que jamais sejam empilhados 2 banners (PWA + Push) simultaneamente:
 * - Prioridade 1: Instalação do PWA (se não instalado e não dispensado nos últimos 7 dias).
 * - Prioridade 2: Ativação de Web Push em 1 toque (se elegível, em estado 'ready' e não dispensado).
 * - Oculto quando o aluno ainda não possui turma ou quando já concluiu/dispensou ambos.
 */
export function RetentionSmartBanner() {
  const { user } = useAuth();
  const isOnline = useOnlineStatus();
  const {
    isInstalled,
    platform,
    isInAppBrowser,
    hasNativePrompt,
    installApp,
    isInstallBannerDismissed,
    dismissInstallBanner,
  } = usePWAInstall();

  const {
    status: pushStatus,
    isConfigLoading,
    isToggling,
    actionError,
    enablePush,
    isPushBannerDismissed,
    dismissPushBanner,
  } = usePushNotifications();

  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [pushActivatedSuccess, setPushActivatedSuccess] = useState(false);

  // Não exibe se o aluno ainda não tem turma vinculada
  if (!user?.turma) {
    return null;
  }

  // Confirmação breve após ativação de push em 1 toque
  if (pushActivatedSuccess) {
    return (
      <div className="mb-8 p-4 rounded-2xl glass-card border border-emerald-200/80 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/40 flex items-center justify-between gap-3 animate-in fade-in duration-300">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <p className="text-xs sm:text-sm font-bold text-emerald-900 dark:text-emerald-200">
            Notificações ativadas! Você receberá alertas de novas atividades, provas e avisos do mural.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPushActivatedSuccess(false)}
          className="p-1.5 text-emerald-700/70 dark:text-emerald-300/70 hover:text-emerald-900 dark:hover:text-emerald-100 rounded-lg transition-colors cursor-pointer shrink-0"
          aria-label="Fechar aviso"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  // PRIORIDADE 1: Instalação do PWA
  const shouldShowInstallBanner = !isInstalled && !isInstallBannerDismissed;

  if (shouldShowInstallBanner) {
    const handleInstallClick = async () => {
      if (hasNativePrompt && !isInAppBrowser && platform !== 'ios') {
        const outcome = await installApp();
        if (outcome === 'unavailable') {
          setIsGuideOpen(true);
        }
        return;
      }
      setIsGuideOpen(true);
    };

    const installDescription =
      platform === 'ios'
        ? 'Adicione o Prumo à tela inicial pelo Safari para acesso rápido offline e liberar alertas de provas.'
        : 'Acesse o calendário da turma em tela cheia, consulte atividades mesmo offline e receba alertas.';

    return (
      <>
        <div className="mb-8 p-4 sm:p-5 rounded-2xl glass-card border border-primary/20 dark:border-primary/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2 duration-500">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-primary/10 dark:bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
                Instale o Prumo no celular
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                {installDescription}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={dismissInstallBanner}
              className="px-3.5 py-2 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              Agora não
            </button>
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="px-4 py-2 bg-primary hover:bg-primary/90 text-white text-xs font-bold rounded-xl shadow-sm shadow-primary/20 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{platform === 'ios' ? 'Como instalar' : 'Instalar app'}</span>
            </button>
          </div>
        </div>

        <PWAInstallGuideModal
          isOpen={isGuideOpen}
          onClose={() => setIsGuideOpen(false)}
          contextHint={
            platform === 'ios'
              ? 'Após adicionar à Tela de Início, abra o Prumo pelo ícone criado para ativar os alertas de provas e avisos.'
              : undefined
          }
        />
      </>
    );
  }

  // PRIORIDADE 2: Ativação de Web Push em 1 toque
  const canPromptPushDirectly = isInstalled || (platform !== 'ios' && !isInAppBrowser);
  const shouldShowPushBanner =
    isOnline &&
    !isConfigLoading &&
    canPromptPushDirectly &&
    pushStatus === 'ready' &&
    !isPushBannerDismissed;

  if (shouldShowPushBanner) {
    const handleEnablePush = async () => {
      const ok = await enablePush();
      if (ok) {
        setPushActivatedSuccess(true);
      }
    };

    return (
      <div className="mb-8 p-4 sm:p-5 rounded-2xl glass-card border border-primary/20 dark:border-primary/30 flex flex-col gap-3 animate-in fade-in slide-in-from-top-2 duration-500">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-primary/10 dark:bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
                Ative alertas de provas e avisos
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                Receba notificações instantâneas de novas atividades da turma, avisos do mural e lembretes na véspera.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={dismissPushBanner}
              disabled={isToggling}
              className="px-3.5 py-2 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              Agora não
            </button>
            <button
              type="button"
              onClick={() => void handleEnablePush()}
              disabled={isToggling}
              className="px-4 py-2 bg-primary hover:bg-primary/90 text-white text-xs font-bold rounded-xl shadow-sm shadow-primary/20 flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              {isToggling ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <BellRing className="w-3.5 h-3.5" />
              )}
              <span>{isToggling ? 'Ativando...' : 'Ativar em 1 toque'}</span>
            </button>
          </div>
        </div>

        {actionError && (
          <p className="text-xs font-semibold text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl px-3 py-2">
            {actionError}
          </p>
        )}
      </div>
    );
  }

  return null;
}
