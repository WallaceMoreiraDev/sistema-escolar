import { useState } from 'react';
import { Smartphone, Download } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { PWAInstallGuideModal } from './PWAInstallGuideModal';

export function PWAInstallPrompt() {
  const { isInstalled, hasNativePrompt, isInAppBrowser, platform, installApp } = usePWAInstall();
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  // Se o aplicativo já estiver instalado no dispositivo, não exibe o prompt
  if (isInstalled) {
    return null;
  }

  const handleAction = async () => {
    if (hasNativePrompt && !isInAppBrowser && platform !== 'ios') {
      const outcome = await installApp();
      if (outcome === 'unavailable') {
        setIsGuideOpen(true);
      }
      return;
    }

    setIsGuideOpen(true);
  };

  return (
    <>
      <div className="w-full p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-800/70 backdrop-blur-sm shadow-sm flex flex-col gap-3 transition-all animate-in fade-in duration-300">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 dark:bg-primary/15 text-primary flex items-center justify-center shrink-0 mt-0.5">
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
              Instalar Prumo no Celular
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              Acesse tarefas, avisos offline e alertas de provas com 1 toque.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleAction()}
          className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-white font-bold py-2.5 px-4 rounded-xl shadow-sm hover:shadow transition-all text-xs active:scale-95 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Instalar Aplicativo</span>
        </button>
      </div>

      <PWAInstallGuideModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />
    </>
  );
}
