import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Coins,
  Inbox,
  LayoutTemplate,
  Megaphone,
  School,
  ShieldAlert,
} from 'lucide-react';
import { usePendingRequests } from './hooks/usePendingRequests';
import { useAdminCycleReports } from '@/features/class-admin/hooks/useClassCycle';
import { AdminMobileNav, AdminNavGroup } from './components/AdminMobileNav';

export function SystemAdminPage() {
  const location = useLocation();
  const { data: pendingResponse, isError: isPendingError } = usePendingRequests(1);
  const { data: reportsResponse, isError: isReportsError } = useAdminCycleReports(
    1,
    10,
    'pendente'
  );

  const requestsPendingCount = !isPendingError
    ? (pendingResponse?.meta?.pagination?.total ?? 0)
    : 0;
  const reportsPendingCount = !isReportsError
    ? (reportsResponse?.meta?.totalPendentes ?? 0)
    : 0;
  const pendingCount = requestsPendingCount + reportsPendingCount;

  const groups: AdminNavGroup[] = [
    {
      title: 'Visão Geral',
      items: [{ slug: 'estatisticas', label: 'Estatísticas', icon: BarChart3 }],
    },
    {
      title: 'Gestão Escolar',
      items: [
        { slug: 'turmas', label: 'Turmas Ativas', icon: School },
        {
          slug: 'solicitacoes',
          label: 'Solicitações',
          icon: Inbox,
          badgeCount: pendingCount,
        },
        { slug: 'gremio', label: 'Grêmio Estudantil', icon: Award },
      ],
    },
    {
      title: 'Comunicação',
      items: [
        { slug: 'mural', label: 'Mural da Escola', icon: Megaphone },
        { slug: 'comunicados', label: 'Banners & Comunicados', icon: LayoutTemplate },
      ],
    },
    {
      title: 'Plataforma',
      items: [
        { slug: 'financiamento', label: 'Financiamento', icon: Coins },
        { slug: 'sistema', label: 'Saúde e Segurança', icon: ShieldAlert },
      ],
    },
  ];

  const pathSegments = location.pathname.split('/').filter(Boolean);
  const lastSegment = pathSegments[pathSegments.length - 1] || 'estatisticas';
  const allItems = groups.flatMap((g) => g.items);
  const currentSlug = allItems.some((item) => item.slug === lastSegment)
    ? lastSegment
    : 'estatisticas';

  return (
    <div className="w-full animate-in fade-in duration-200">
      <header className="mb-4 xl:mb-6">
        <h1 className="text-xl sm:text-2xl xl:text-3xl font-bold text-slate-900 dark:text-white">
          Painel do Administrador Geral
        </h1>
        <p className="hidden sm:block text-xs xl:text-sm text-slate-500 dark:text-slate-400">
          QG do Sistema. Acesso restrito à diretoria e administração da plataforma.
        </p>
      </header>

      {/* Navegação mobile/tablet (< xl): barra de pílulas + Bottom Sheet */}
      <AdminMobileNav groups={groups} currentSlug={currentSlug} pendingCount={pendingCount} />

      {/* Layout em 2 colunas no desktop xl+ */}
      <div className="flex flex-col xl:flex-row items-start gap-6">
        <aside
          aria-label="Seções do Painel Administrativo"
          className="hidden xl:block w-52 shrink-0 sticky top-6"
        >
          <nav className="glass-panel p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 space-y-4">
            {groups.map((group) => (
              <div key={group.title} className="space-y-1">
                <p className="px-2.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {group.items.map(({ slug, label, icon: Icon, badgeCount }) => (
                    <NavLink
                      key={slug}
                      to={`/app/painel-admin/${slug}`}
                      className={({ isActive }) =>
                        `flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-bold transition-colors duration-200 ${
                          isActive
                            ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/20'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className="flex items-center gap-2 min-w-0">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{label}</span>
                          </span>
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
              </div>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 flex-1 w-full">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
