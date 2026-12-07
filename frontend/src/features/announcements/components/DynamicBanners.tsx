import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  Info,
  Megaphone,
  X,
} from 'lucide-react';
import type { AnnouncementStyle, PlatformAnnouncementDTO } from '@shared/types';
import {
  useActiveAnnouncements,
  useDismissAnnouncement,
} from '../hooks/useActiveAnnouncements';
import { isSafeUrl } from '@/utils/urlSecurity';

const STYLE_MAP: Record<
  AnnouncementStyle,
  {
    containerClass: string;
    iconWrapperClass: string;
    buttonClass: string;
    Icon: typeof Info;
  }
> = {
  info: {
    containerClass:
      'border-blue-200/80 dark:border-blue-500/30 bg-gradient-to-r from-blue-500/10 via-sky-500/5 to-transparent dark:from-blue-500/15 dark:via-sky-500/10 dark:to-slate-900/60',
    iconWrapperClass:
      'bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300 border-blue-200/80 dark:border-blue-500/30',
    buttonClass:
      'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20',
    Icon: Info,
  },
  destaque: {
    containerClass:
      'border-primary/25 dark:border-primary/35 bg-gradient-to-r from-primary/15 via-orange-500/10 to-transparent dark:from-primary/20 dark:via-orange-500/10 dark:to-slate-900/60',
    iconWrapperClass:
      'bg-primary/15 dark:bg-primary/25 text-primary border-primary/25 dark:border-primary/40',
    buttonClass:
      'bg-primary hover:bg-primary/90 text-white shadow-primary/20',
    Icon: Megaphone,
  },
  alerta: {
    containerClass:
      'border-amber-300/80 dark:border-amber-500/35 bg-gradient-to-r from-amber-500/15 via-orange-500/5 to-transparent dark:from-amber-500/20 dark:via-orange-500/10 dark:to-slate-900/60',
    iconWrapperClass:
      'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-500/30',
    buttonClass:
      'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/20',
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
 * Renderiza até 3 banners dinâmicos ativos retornados por `GET /api/comunicados-ativos`
 * no topo do Dashboard do usuário autenticado.
 */
export function DynamicBanners() {
  const navigate = useNavigate();
  const { data: response } = useActiveAnnouncements();
  const dismissMutation = useDismissAnnouncement();

  const banners = response?.data?.banners ?? [];
  if (banners.length === 0) return null;

  const renderCta = (banner: PlatformAnnouncementDTO, buttonClass: string) => {
    if (!banner.ctaLabel || !banner.ctaUrl) return null;

    const ctaUrl = banner.ctaUrl.trim();
    if (isInternalAppRoute(ctaUrl)) {
      return (
        <button
          type="button"
          onClick={() => navigate(ctaUrl)}
          className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-all hover:scale-105 active:scale-95 cursor-pointer ${buttonClass}`}
        >
          <span>{banner.ctaLabel}</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </button>
      );
    }

    if (isSafeHttpsUrl(ctaUrl)) {
      return (
        <a
          href={ctaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-all hover:scale-105 active:scale-95 ${buttonClass}`}
        >
          <span>{banner.ctaLabel}</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>
      );
    }

    return null;
  };

  return (
    <div className="space-y-3 mb-6">
      {banners.slice(0, 3).map((banner) => {
        const cfg = STYLE_MAP[banner.estilo] ?? STYLE_MAP.info;
        const { Icon } = cfg;

        return (
          <div
            key={banner.id}
            className={`glass-card p-4 sm:p-5 rounded-2xl border backdrop-blur-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2 duration-500 ${cfg.containerClass}`}
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${cfg.iconWrapperClass}`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
                  {banner.titulo}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed whitespace-pre-line">
                  {banner.mensagem}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              {renderCta(banner, cfg.buttonClass)}
              {banner.dispensavel && (
                <button
                  type="button"
                  onClick={() => dismissMutation.mutate(banner.id)}
                  disabled={dismissMutation.isPending}
                  className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-white/60 dark:hover:bg-slate-800/70 rounded-xl transition-colors cursor-pointer shrink-0"
                  title="Fechar aviso"
                  aria-label="Dispensar banner"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
