import { useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Loader2,
  Send,
  Smartphone,
} from 'lucide-react';
import type { UpdateNotificationPreferencesPayload } from '@shared/types';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { usePWAInstall, type PWAPlatform } from '@/hooks/usePWAInstall';
import { ApiError } from '@/utils/apiError';
import { getErrorMessage } from '@/utils/errorMessages';
import { usePushNotifications } from '../hooks/usePushNotifications';

interface NotificationSettingsSectionProps {
  /** Abre o guia visual de instalação PWA quando iOS/WebView exigir instalação prévia. */
  onOpenInstallGuide: (contextHint?: string) => void;
}

interface PreferenceItem {
  key: 'novasAtividades' | 'avisosGerais' | 'lembretesVespera';
  title: string;
  description: string;
}

const ACTIVE_PREFERENCE_ITEMS: readonly PreferenceItem[] = [
  {
    key: 'novasAtividades',
    title: 'Novas atividades e provas da turma',
    description: 'Receba aviso quando um líder cadastrar prova, trabalho ou tarefa.',
  },
  {
    key: 'avisosGerais',
    title: 'Avisos do Mural Geral',
    description: 'Comunicados oficiais da diretoria e coordenação.',
  },
  {
    key: 'lembretesVespera',
    title: 'Lembretes na véspera (19h)',
    description: 'Resumo das entregas pendentes para o dia seguinte.',
  },
];

const TROUBLESHOOT_STEPS_BY_PLATFORM: Record<
  'android' | 'ios' | 'desktop',
  { title: string; steps: readonly string[] }
> = {
  android: {
    title: 'Como verificar no Android',
    steps: [
      'Abra Configurações do celular -> Apps -> Chrome (ou Prumo) -> Notificações e confirme que estão ativadas.',
      'Verifique se o modo Não Perturbe não está silenciando os alertas.',
      'Em Bateria, remova restrições em segundo plano para permitir o recebimento imediato.',
    ],
  },
  ios: {
    title: 'Como verificar no iPhone / iPad',
    steps: [
      'Abra Ajustes -> Notificações -> Prumo e confirme que Permitir Notificações está ativado.',
      'Confira se a opção Banners está marcada para exibir os alertas na tela.',
      'Verifique se o Modo Foco (ou Não Perturbe) não está silenciando o aplicativo.',
    ],
  },
  desktop: {
    title: 'Como verificar no Computador',
    steps: [
      'Abra Configurações do sistema (Windows/macOS) -> Notificações e confirme que o navegador (Chrome/Edge) está com notificações ativadas.',
      'Verifique se o Não Perturbe ou Assistente de Foco do sistema está desligado.',
    ],
  },
};

function resolveTroubleshootPlatform(platform: PWAPlatform): 'android' | 'ios' | 'desktop' {
  if (platform === 'android' || platform === 'ios') {
    return platform;
  }
  return 'desktop';
}

/**
 * Seção de gestão de Notificações Web Push e 3 preferências granulares integradas ao ProfileModal.
 */
export function NotificationSettingsSection({
  onOpenInstallGuide,
}: NotificationSettingsSectionProps) {
  const isOnline = useOnlineStatus();
  const { platform } = usePWAInstall();
  const {
    status,
    preferencias,
    activeDevicesCount,
    isConfigLoading,
    isToggling,
    isSendingTest,
    actionError,
    enablePush,
    disablePush,
    updatePreference,
    sendTest,
  } = usePushNotifications();

  const [testFeedback, setTestFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const troubleshootContent =
    TROUBLESHOOT_STEPS_BY_PLATFORM[resolveTroubleshootPlatform(platform)];

  const handleTogglePreference = (
    key: PreferenceItem['key'],
    currentValue: boolean
  ) => {
    const patch: UpdateNotificationPreferencesPayload = {
      [key]: !currentValue,
    };
    updatePreference(patch);
  };

  const handleSendTest = async () => {
    setTestFeedback(null);
    try {
      const res = await sendTest();
      if (res.data.sentCount > 0) {
        setTestFeedback({
          type: 'success',
          text: 'Notificação de teste enviada! Confira a barra de notificações do aparelho.',
        });
      } else if (res.data.expiredRemovedCount > 0) {
        setTestFeedback({
          type: 'error',
          text: 'A assinatura deste aparelho havia expirado e foi limpa automaticamente. Toque em "Ativar Notificações" para reconectar.',
        });
      } else {
        setTestFeedback({
          type: 'error',
          text: 'Nenhum dispositivo ativo encontrado para receber o teste.',
        });
      }
    } catch (err) {
      const message =
        err instanceof ApiError
          ? getErrorMessage(err.code, err.message)
          : 'Não foi possível enviar a notificação de teste.';
      setTestFeedback({ type: 'error', text: message });
    }
  };

  const statusBadge = (() => {
    switch (status) {
      case 'active':
        return {
          label: 'Ativas',
          className:
            'bg-emerald-100 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
        };
      case 'denied':
        return {
          label: 'Bloqueadas',
          className:
            'bg-rose-100 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
        };
      case 'ios-needs-pwa':
      case 'in-app-browser':
        return {
          label: 'Requer App',
          className:
            'bg-amber-100 text-amber-800 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
        };
      case 'not-configured':
      case 'unsupported':
        return {
          label: 'Indisponível',
          className:
            'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        };
      default:
        return {
          label: 'Desativadas',
          className:
            'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        };
    }
  })();

  return (
    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3.5">
      {/* Cabeçalho da Seção */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-primary/10 dark:bg-primary/15 text-primary flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Notificações Push
          </h4>
        </div>
        {!isConfigLoading && (
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge.className}`}
          >
            {statusBadge.label}
          </span>
        )}
      </div>

      {/* Skeleton de carregamento */}
      {isConfigLoading ? (
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 space-y-3 animate-pulse">
          <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-2/3" />
          <div className="h-9 bg-slate-200 dark:bg-slate-700 rounded-xl w-full" />
          <div className="h-10 bg-slate-200/70 dark:bg-slate-700/70 rounded-xl w-full" />
        </div>
      ) : (
        <div className="space-y-3">
          {/* Card de Status e Ação Principal */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-3">
            {status === 'active' && (
              <>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Alertas ativados neste aparelho
                  {activeDevicesCount > 1
                    ? ` (${activeDevicesCount} dispositivos conectados).`
                    : '.'}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSendTest()}
                    disabled={isSendingTest || !isOnline}
                    className="flex-1 min-w-[140px] py-2 px-3 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-50 cursor-pointer shadow-xs"
                  >
                    {isSendingTest ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5 text-primary" />
                    )}
                    <span>{isSendingTest ? 'Enviando...' : 'Testar notificação'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void disablePush()}
                    disabled={isToggling}
                    className="py-2 px-3 rounded-xl bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-500/15 border border-slate-200 dark:border-slate-700 hover:border-rose-200 dark:hover:border-rose-500/30 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                  >
                    {isToggling ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <BellOff className="w-3.5 h-3.5" />
                    )}
                    <span>Desativar neste aparelho</span>
                  </button>
                </div>

                {/* Ajuda contextual expansível por plataforma */}
                <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                  <button
                    type="button"
                    onClick={() => setIsHelpOpen((prev) => !prev)}
                    aria-expanded={isHelpOpen}
                    className="w-full flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer py-0.5"
                  >
                    <span className="inline-flex items-center gap-1.5 text-left">
                      <HelpCircle className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span>Não recebeu a notificação? Veja como resolver</span>
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                        isHelpOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isHelpOpen && (
                    <div className="mt-2.5 p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/70 space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                      <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                        {troubleshootContent.title}
                      </p>
                      <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed list-disc pl-4">
                        {troubleshootContent.steps.map((step, index) => (
                          <li key={index}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </>
            )}

            {status === 'ready' && (
              <>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Receba alertas instantâneos de provas, atividades da turma e comunicados urgentes do mural.
                </p>
                <button
                  type="button"
                  onClick={() => void enablePush()}
                  disabled={isToggling || !isOnline}
                  className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm shadow-primary/20 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {isToggling ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <BellRing className="w-4 h-4" />
                  )}
                  <span>{isToggling ? 'Ativando...' : 'Ativar Notificações'}</span>
                </button>
              </>
            )}

            {(status === 'ios-needs-pwa' || status === 'in-app-browser') && (
              <>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {status === 'ios-needs-pwa'
                    ? 'No iPhone/iPad, adicione o Prumo à Tela de Início pelo Safari para liberar notificações de provas e avisos.'
                    : 'Você está em um navegador interno. Abra o Prumo no Chrome ou Safari e instale o app para receber notificações.'}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onOpenInstallGuide(
                      'Passo 1: instale o Prumo na tela inicial seguindo as instruções abaixo. Passo 2: abra o app pelo ícone criado e toque em "Ativar Notificações".'
                    )
                  }
                  className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm shadow-primary/20 transition-all active:scale-95 cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Ativar Notificações (Ver 2 passos)</span>
                </button>
              </>
            )}

            {status === 'denied' && (
              <div className="flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500 dark:text-rose-400" />
                <div>
                  <strong className="font-bold block mb-0.5">
                    Notificações bloqueadas no navegador
                  </strong>
                  Para reativar, toque no ícone de cadeado ou configurações ao lado do endereço do site, altere <strong>Notificações</strong> para <strong>Permitir</strong> e recarregue a página.
                </div>
              </div>
            )}

            {status === 'not-configured' && (
              <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
                <span>
                  O serviço de notificações push ainda está sendo configurado pela administração. Em breve você poderá ativá-lo aqui.
                </span>
              </div>
            )}

            {status === 'unsupported' && (
              <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
                <span>
                  Este navegador não oferece suporte a Notificações Web Push. Use Chrome, Edge ou Safari atualizado (iOS 16.4+).
                </span>
              </div>
            )}
          </div>

          {/* Feedback Inline de Erro ou Teste */}
          {actionError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300 text-xs font-medium flex items-start gap-2 animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{actionError}</span>
            </div>
          )}

          {testFeedback && (
            <div
              className={`p-3 rounded-xl border text-xs font-medium flex items-start gap-2 animate-in fade-in duration-200 ${
                testFeedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                  : 'bg-red-50 dark:bg-red-500/15 border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300'
              }`}
            >
              {testFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500 dark:text-red-400" />
              )}
              <span>{testFeedback.text}</span>
            </div>
          )}

          {/* 3 Toggles Granulares (somente os canais ativos na plataforma hoje) */}
          {preferencias && (
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Canais de aviso
              </span>

              <div className="space-y-2">
                {ACTIVE_PREFERENCE_ITEMS.map((item) => {
                  const checked = Boolean(preferencias[item.key]);
                  return (
                    <label
                      key={item.key}
                      className={`flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700/70 bg-white dark:bg-slate-900/80 transition-colors ${
                        !isOnline
                          ? 'opacity-60 cursor-not-allowed'
                          : 'hover:border-slate-300 dark:hover:border-slate-600 cursor-pointer'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block leading-snug">
                          {item.title}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5 leading-snug">
                          {item.description}
                        </span>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        aria-label={item.title}
                        disabled={!isOnline}
                        onClick={() => handleTogglePreference(item.key, checked)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer disabled:cursor-not-allowed ${
                          checked ? 'bg-primary' : 'bg-slate-200 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                            checked ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
