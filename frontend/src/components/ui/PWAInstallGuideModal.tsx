import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Menu,
  Monitor,
  MoreVertical,
  PlusCircle,
  PlusSquare,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';

interface PWAInstallGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Mensagem contextual opcional (ex: quando aberto a partir das configurações de notificação no iOS). */
  contextHint?: string;
}

/**
 * Ícone SVG inline fiel ao botão Compartilhar oficial do iOS Safari (quadrado aberto com seta para cima).
 */
function AppleShareIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="m8 7 4-4 4 4" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

/**
 * Guia visual de instalação PWA adaptado exatamente ao aparelho e navegador detectados:
 * - Cenário A: Navegador interno (WhatsApp / Instagram / Facebook WebView)
 * - Cenário B: iPhone/iPad fora do Safari (ex: Chrome no iOS)
 * - Cenário C: iPhone/iPad no Safari (Bottom Sheet ancorada na base apontando para o ícone Compartilhar)
 * - Cenário D: Android (sem prompt nativo) ou Desktop
 */
export function PWAInstallGuideModal({
  isOpen,
  onClose,
  contextHint,
}: PWAInstallGuideModalProps) {
  const { platform, browser, isInAppBrowser } = usePWAInstall();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleCopyLink = async () => {
    if (!appUrl) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback silencioso caso o navegador bloqueie clipboard
    }
  };

  // CENÁRIO C: iPhone/iPad no Safari -> Bottom Sheet ancorada na parte inferior
  if (platform === 'ios' && browser === 'safari' && !isInAppBrowser) {
    return createPortal(
      <div
        className="fixed inset-0 z-[100000] flex items-end justify-center bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={onClose}
      >
        <div
          className="glass-panel w-full sm:max-w-md sm:mx-auto rounded-t-[2rem] shadow-2xl border-t border-x border-white/30 dark:border-slate-700/60 p-6 pb-5 animate-in slide-in-from-bottom-6 duration-300 relative text-left bg-white/95 dark:bg-slate-900/95"
          style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 1.25rem)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Alça superior sutil */}
          <div className="w-12 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 mx-auto mb-4" />

          <button
            type="button"
            onClick={onClose}
            className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Fechar guia de instalação"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 mb-3 pr-8">
            <div className="w-11 h-11 rounded-2xl bg-primary/10 dark:bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-slate-100 leading-tight">
                Instalar no iPhone / iPad
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                Adicione o Prumo à Tela de Início pelo Safari
              </p>
            </div>
          </div>

          {contextHint && (
            <div className="mb-4 p-3 rounded-xl bg-primary/5 dark:bg-primary/10 border border-primary/15 dark:border-primary/25 text-xs font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
              {contextHint}
            </div>
          )}

          <div className="space-y-3 mb-5">
            {/* Passo 1 */}
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
              <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-[#007AFF] dark:text-sky-400 border border-sky-200/80 dark:border-sky-500/30 flex items-center justify-center shrink-0 shadow-xs">
                <AppleShareIcon className="w-5 h-5" />
              </div>
              <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 leading-snug">
                1. Toque no ícone de <strong className="font-extrabold text-[#007AFF] dark:text-sky-400">Compartilhar</strong> na barra do Safari
              </p>
            </div>

            {/* Passo 2 */}
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-500/30 flex items-center justify-center shrink-0 shadow-xs">
                <PlusSquare className="w-5 h-5" />
              </div>
              <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 leading-snug">
                2. Role para baixo e toque em <strong className="font-extrabold text-slate-900 dark:text-white">Adicionar à Tela de Início</strong>
              </p>
            </div>

            {/* Passo 3 */}
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
              <div className="w-9 h-9 rounded-xl bg-primary/10 dark:bg-primary/15 text-primary border border-primary/20 dark:border-primary/30 flex items-center justify-center shrink-0 font-black text-xs shadow-xs">
                3
              </div>
              <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 leading-snug">
                3. Toque em <strong className="font-extrabold text-slate-900 dark:text-white">Adicionar</strong> no canto superior direito e abra o Prumo pelo ícone na tela inicial.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl text-xs sm:text-sm shadow-md shadow-primary/20 transition-all active:scale-95 cursor-pointer"
          >
            Entendi
          </button>

          {/* Indicador direcional suave apontando para a barra inferior do Safari */}
          <div className="mt-4 flex flex-col items-center text-center gap-1">
            <p className="text-[11px] text-slate-400 dark:text-slate-400 font-medium">
              No iPad ou barra superior, o ícone Compartilhar fica no topo.
            </p>
            <div className="text-[#007AFF] dark:text-sky-400 animate-bounce pt-0.5" aria-hidden="true">
              <ChevronDown className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  // CENÁRIO A (In-App Browser), CENÁRIO B (iOS fora do Safari), CENÁRIO D (Android / Desktop)
  const isIOSNonSafari = platform === 'ios' && browser !== 'safari' && !isInAppBrowser;
  const isAndroid = platform === 'android';

  return createPortal(
    <div
      className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="glass-panel w-full max-w-md rounded-[2rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 border border-white/20 dark:border-slate-700/60 p-6 sm:p-7 flex flex-col relative text-left bg-white/95 dark:bg-slate-900/95"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          aria-label="Fechar guia de instalação"
        >
          <X className="w-5 h-5" />
        </button>

        {/* CENÁRIO A: Navegador Interno (WhatsApp / Instagram / Facebook) */}
        {isInAppBrowser ? (
          <>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-500/30 flex items-center justify-center mb-4">
              <ExternalLink className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-black text-slate-900 dark:text-slate-100 mb-2">
              Abra no navegador do celular
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 leading-relaxed">
              Você abriu pelo navegador interno. Para instalar o Prumo e receber notificações, abra este link no{' '}
              <strong className="font-bold text-slate-900 dark:text-white">Chrome (Android)</strong> ou{' '}
              <strong className="font-bold text-slate-900 dark:text-white">Safari (iPhone)</strong>.
            </p>

            {contextHint && (
              <div className="mb-5 p-3 rounded-xl bg-primary/5 dark:bg-primary/10 border border-primary/15 dark:border-primary/25 text-xs font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
                {contextHint}
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className={`w-full py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-95 shadow-md cursor-pointer ${
                copied
                  ? 'bg-emerald-600 text-white shadow-emerald-600/20'
                  : 'bg-primary hover:bg-primary/90 text-white shadow-primary/20'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Link copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar Link do App</span>
                </>
              )}
            </button>
          </>
        ) : isIOSNonSafari ? (
          /* CENÁRIO B: iPhone/iPad fora do Safari (ex: Chrome no iOS) */
          <>
            <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-500/15 text-[#007AFF] dark:text-sky-400 border border-sky-200/80 dark:border-sky-500/30 flex items-center justify-center mb-4">
              <Smartphone className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-black text-slate-900 dark:text-slate-100 mb-2">
              Use o Safari para instalar no iPhone
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 leading-relaxed">
              No iOS, a instalação do Prumo como aplicativo e o envio de notificações exigem o navegador{' '}
              <strong className="font-bold text-slate-900 dark:text-white">Safari</strong>. Copie o link abaixo e abra no Safari.
            </p>

            {contextHint && (
              <div className="mb-5 p-3 rounded-xl bg-primary/5 dark:bg-primary/10 border border-primary/15 dark:border-primary/25 text-xs font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
                {contextHint}
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className={`w-full py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-95 shadow-md cursor-pointer ${
                copied
                  ? 'bg-emerald-600 text-white shadow-emerald-600/20'
                  : 'bg-primary hover:bg-primary/90 text-white shadow-primary/20'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Link copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar Link</span>
                </>
              )}
            </button>
          </>
        ) : isAndroid ? (
          /* CENÁRIO D1: Android sem prompt nativo disponível */
          <>
            <div className="w-12 h-12 rounded-2xl bg-primary/10 dark:bg-primary/15 text-primary flex items-center justify-center mb-4">
              <Smartphone className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-black text-slate-900 dark:text-slate-100 mb-1.5">
              Instalar no Android
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-5 leading-relaxed">
              Adicione o Prumo à tela inicial em poucos segundos:
            </p>

            <div className="space-y-3 mb-6">
              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
                <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                  {browser === 'samsung' ? (
                    <Menu className="w-4 h-4" />
                  ) : (
                    <MoreVertical className="w-4 h-4" />
                  )}
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                  <strong className="font-bold text-slate-900 dark:text-slate-100 block mb-0.5">
                    {browser === 'samsung'
                      ? '1. Abra o menu do Samsung Internet'
                      : '1. Toque no menu do navegador (3 pontinhos)'}
                  </strong>
                  {browser === 'samsung'
                    ? 'Toque no ícone de três linhas no canto inferior direito.'
                    : 'Localizado no canto superior direito da barra de endereços.'}
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-500/30 flex items-center justify-center shrink-0">
                  <PlusSquare className="w-4 h-4" />
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                  <strong className="font-bold text-slate-900 dark:text-slate-100 block mb-0.5">
                    2. Instalar aplicativo / Adicionar à tela inicial
                  </strong>
                  Selecione a opção de instalação e confirme para criar o atalho do Prumo.
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl text-xs sm:text-sm shadow-md shadow-primary/20 transition-all active:scale-95 cursor-pointer"
            >
              Entendi
            </button>
          </>
        ) : (
          /* CENÁRIO D2: Desktop sem prompt nativo disponível */
          <>
            <div className="w-12 h-12 rounded-2xl bg-primary/10 dark:bg-primary/15 text-primary flex items-center justify-center mb-4">
              <Monitor className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-black text-slate-900 dark:text-slate-100 mb-1.5">
              Instalar no Computador
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-5 leading-relaxed">
              Instale o Prumo como aplicativo de área de trabalho para abrir em janela dedicada:
            </p>

            <div className="space-y-3 mb-6">
              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70">
                <div className="w-8 h-8 rounded-xl bg-primary/10 dark:bg-primary/15 text-primary flex items-center justify-center shrink-0 mt-0.5">
                  <PlusCircle className="w-4 h-4" />
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                  <strong className="font-bold text-slate-900 dark:text-slate-100 block mb-0.5">
                    Ícone na Barra de Endereços
                  </strong>
                  Clique no ícone de instalação localizado no canto direito da barra de endereços do{' '}
                  {browser === 'edge' ? 'Microsoft Edge' : 'Chrome'} e confirme em &quot;Instalar&quot;.
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl text-xs sm:text-sm shadow-md shadow-primary/20 transition-all active:scale-95 cursor-pointer"
            >
              Entendi
            </button>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
