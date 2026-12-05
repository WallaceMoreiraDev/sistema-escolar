import { Moon, Monitor, Sun } from 'lucide-react';
import { useTheme, type ThemeMode } from '@/contexts/ThemeContext';

interface ThemeToggleProps {
  variant?: 'icon' | 'segmented';
  className?: string;
}

const THEME_OPTIONS: Array<{
  mode: ThemeMode;
  label: string;
  icon: typeof Sun;
}> = [
  { mode: 'light', label: 'Claro', icon: Sun },
  { mode: 'dark', label: 'Escuro', icon: Moon },
  { mode: 'system', label: 'Sistema', icon: Monitor },
];

/**
 * Controle de alternância de tema da Plataforma Prumo.
 * - `variant="icon"`: alternância rápida entre Claro e Escuro para cabeçalhos e barras laterais.
 * - `variant="segmented"`: seletor completo Claro / Escuro / Sistema para Perfil e Drawer Mobile.
 */
export function ThemeToggle({ variant = 'icon', className = '' }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();

  if (variant === 'icon') {
    const isDark = resolvedTheme === 'dark';
    const nextLabel = isDark ? 'Ativar tema claro' : 'Ativar tema escuro';

    return (
      <button
        type="button"
        onClick={toggleTheme}
        className={`p-2 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-primary hover:bg-slate-200/70 dark:hover:bg-slate-700/80 shadow-sm transition-all active:scale-95 cursor-pointer ${className}`}
        title={nextLabel}
        aria-label={nextLabel}
      >
        {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </button>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Preferência de aparência"
      className={`grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 ${className}`}
    >
      {THEME_OPTIONS.map(({ mode, label, icon: Icon }) => {
        const isSelected = theme === mode;
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => setTheme(mode)}
            className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              isSelected
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm ring-1 ring-slate-200/80 dark:ring-slate-700'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-primary' : ''}`} />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
