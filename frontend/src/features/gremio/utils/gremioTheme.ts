import { GremioThemeColor } from '@shared/types';

export interface GremioThemeTokens {
  id: GremioThemeColor;
  label: string;
  swatchClass: string;
  glowClass: string;
  badgeClass: string;
  softBgClass: string;
  borderClass: string;
  buttonClass: string;
  accentTextClass: string;
}

export const GREMIO_THEMES: Record<GremioThemeColor, GremioThemeTokens> = {
  rubi: {
    id: 'rubi',
    label: 'Rubi Prumo',
    swatchClass: 'bg-rose-600',
    glowClass: 'bg-rose-500/20',
    badgeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/25',
    softBgClass: 'bg-rose-500/10',
    borderClass: 'border-rose-500/25',
    buttonClass: 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/25',
    accentTextClass: 'text-rose-600 dark:text-rose-400',
  },
  azul: {
    id: 'azul',
    label: 'Azul Royal',
    swatchClass: 'bg-sky-600',
    glowClass: 'bg-sky-500/20',
    badgeClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/25',
    softBgClass: 'bg-sky-500/10',
    borderClass: 'border-sky-500/25',
    buttonClass: 'bg-sky-600 hover:bg-sky-700 text-white shadow-sky-600/25',
    accentTextClass: 'text-sky-600 dark:text-sky-400',
  },
  esmeralda: {
    id: 'esmeralda',
    label: 'Esmeralda',
    swatchClass: 'bg-emerald-600',
    glowClass: 'bg-emerald-500/20',
    badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
    softBgClass: 'bg-emerald-500/10',
    borderClass: 'border-emerald-500/25',
    buttonClass: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/25',
    accentTextClass: 'text-emerald-600 dark:text-emerald-400',
  },
  violeta: {
    id: 'violeta',
    label: 'Violeta',
    swatchClass: 'bg-violet-600',
    glowClass: 'bg-violet-500/20',
    badgeClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/25',
    softBgClass: 'bg-violet-500/10',
    borderClass: 'border-violet-500/25',
    buttonClass: 'bg-violet-600 hover:bg-violet-700 text-white shadow-violet-600/25',
    accentTextClass: 'text-violet-600 dark:text-violet-400',
  },
  ambar: {
    id: 'ambar',
    label: 'Âmbar Solar',
    swatchClass: 'bg-amber-600',
    glowClass: 'bg-amber-500/20',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/25',
    softBgClass: 'bg-amber-500/10',
    borderClass: 'border-amber-500/25',
    buttonClass: 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/25',
    accentTextClass: 'text-amber-600 dark:text-amber-400',
  },
  indigo: {
    id: 'indigo',
    label: 'Índigo',
    swatchClass: 'bg-indigo-600',
    glowClass: 'bg-indigo-500/20',
    badgeClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/25',
    softBgClass: 'bg-indigo-500/10',
    borderClass: 'border-indigo-500/25',
    buttonClass: 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/25',
    accentTextClass: 'text-indigo-600 dark:text-indigo-400',
  },
};

export function getGremioTheme(color?: GremioThemeColor | null): GremioThemeTokens {
  if (color && GREMIO_THEMES[color]) {
    return GREMIO_THEMES[color];
  }
  return GREMIO_THEMES.rubi;
}
