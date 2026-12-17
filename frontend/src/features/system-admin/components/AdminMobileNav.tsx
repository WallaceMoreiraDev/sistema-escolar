import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink } from 'react-router-dom';
import { BarChart3, LayoutGrid, X } from 'lucide-react';

export interface AdminNavItem {
  slug: string;
  label: string;
  icon: typeof BarChart3;
  badgeCount?: number;
}

export interface AdminNavGroup {
  title: string;
  items: AdminNavItem[];
}

interface AdminMobileNavProps {
  groups: AdminNavGroup[];
  currentSlug: string;
  pendingCount: number;
}

/**
 * Navegação mobile/tablet (< xl) para o Painel do Administrador Geral:
 * barra horizontal de pílulas sem scrollbar visível + Bottom Sheet com os 4 grupos.
 */
export function AdminMobileNav({ groups, currentSlug, pendingCount }: AdminMobileNavProps) {
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const pillRefs = useRef<Record<string, HTMLAnchorElement | null>>({});

  // Mantém a pílula ativa visível na barra horizontal ao abrir ou trocar de sub-rota
  useEffect(() => {
    const activeEl = pillRefs.current[currentSlug];
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [currentSlug]);

  // Fecha o Bottom Sheet com Escape e trava o scroll do fundo enquanto aberto
  useEffect(() => {
    if (!isSheetOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSheetOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSheetOpen]);

  return (
    <div className="xl:hidden mb-4">
      <div className="glass-panel p-1.5 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 flex items-center gap-1.5">
        {/* Barra horizontal de pílulas com fade lateral */}
        <div className="relative flex-1 min-w-0">
          <nav
            aria-label="Seções do Painel Administrativo"
            className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pr-6"
          >
            {groups.map((group, groupIndex) => (
              <div key={group.title} className="flex items-center gap-1 shrink-0">
                {groupIndex > 0 && (
                  <span
                    aria-hidden="true"
                    className="w-px h-4 bg-slate-200 dark:bg-slate-700/80 mx-0.5 shrink-0"
                  />
                )}
                {group.items.map(({ slug, label, icon: Icon, badgeCount }) => (
                  <NavLink
                    key={slug}
                    ref={(el) => {
                      pillRefs.current[slug] = el;
                    }}
                    to={`/app/painel-admin/${slug}`}
                    className={({ isActive }) =>
                      `flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                        isActive
                          ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/20'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{label}</span>
                        {badgeCount !== undefined && badgeCount > 0 && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none shrink-0 ${
                              isActive
                                ? 'bg-white text-primary'
                                : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                            }`}
                          >
                            {badgeCount}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>

          {/* Fade sutil à direita indicando rolagem horizontal */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-white/95 dark:from-slate-900/95 to-transparent"
          />
        </div>

        {/* Botão compacto para abrir o Bottom Sheet agrupado */}
        <button
          type="button"
          onClick={() => setIsSheetOpen(true)}
          aria-label="Abrir todas as seções do painel"
          aria-expanded={isSheetOpen}
          className="relative shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200/70 dark:border-slate-700/70 transition-colors duration-200 cursor-pointer"
        >
          <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Seções</span>
          {pendingCount > 0 && (
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900"
            />
          )}
        </button>
      </div>

      {/* Bottom Sheet agrupado (< xl) */}
      {isSheetOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100000] xl:hidden flex items-end justify-center bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => setIsSheetOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Seções do Painel Administrativo"
              className="glass-panel w-full max-w-lg rounded-t-3xl border-t border-slate-200/80 dark:border-slate-800 shadow-2xl max-h-[82vh] flex flex-col animate-in slide-in-from-bottom-4 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 pt-4 pb-3 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Seções do Painel
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Escolha uma área para gerenciar
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSheetOpen(false)}
                  aria-label="Fechar lista de seções"
                  className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors duration-150 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-y-auto px-4 py-4 space-y-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                {groups.map((group) => (
                  <div key={group.title} className="space-y-1.5">
                    <p className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {group.title}
                    </p>
                    <div className="space-y-1">
                      {group.items.map(({ slug, label, icon: Icon, badgeCount }) => (
                        <NavLink
                          key={slug}
                          to={`/app/painel-admin/${slug}`}
                          onClick={() => setIsSheetOpen(false)}
                          className={({ isActive }) =>
                            `flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-colors duration-200 ${
                              isActive
                                ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/20'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
                            }`
                          }
                        >
                          {({ isActive }) => (
                            <>
                              <span className="flex items-center gap-2.5 min-w-0">
                                <Icon className="w-4 h-4 shrink-0" />
                                <span className="truncate">{label}</span>
                              </span>
                              {badgeCount !== undefined && badgeCount > 0 && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-black leading-none shrink-0 ${
                                    isActive
                                      ? 'bg-white text-primary'
                                      : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                                  }`}
                                >
                                  {badgeCount}
                                </span>
                              )}
                            </>
                          )}
                        </NavLink>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
