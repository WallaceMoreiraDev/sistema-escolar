import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Coins,
  Inbox,
  LayoutGrid,
  LayoutTemplate,
  Megaphone,
  ShieldAlert,
} from 'lucide-react';
import { AdminStatsSection } from './components/AdminStatsSection';
import { AnnouncementManagementSection } from './components/AnnouncementManagementSection';
import { FundingSection } from './components/FundingSection';
import { GremioAdminSection } from './components/GremioAdminSection';
import { MuralManagementSection } from './components/MuralManagementSection';
import { PendingRequestsSection } from './components/PendingRequestsSection';
import { SystemHealthSection } from './components/SystemHealthSection';
import { usePendingRequests } from './hooks/usePendingRequests';

type AdminTabId =
  | 'estatisticas'
  | 'comunicados'
  | 'mural'
  | 'gremio'
  | 'solicitacoes'
  | 'financiamento'
  | 'sistema';

const VALID_TABS: readonly AdminTabId[] = [
  'estatisticas',
  'comunicados',
  'mural',
  'gremio',
  'solicitacoes',
  'financiamento',
  'sistema',
];

function resolveAdminTab(rawTab: string | null): AdminTabId {
  if (rawTab && (VALID_TABS as readonly string[]).includes(rawTab)) {
    return rawTab as AdminTabId;
  }
  return 'estatisticas';
}

export function SystemAdminPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: pendingResponse } = usePendingRequests(1);

  const activeTab = resolveAdminTab(searchParams.get('tab'));
  const pendingCount = pendingResponse?.meta?.pagination?.total ?? 0;

  const handleSelectTab = (tabId: AdminTabId) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', tabId);
    setSearchParams(nextParams, { replace: true });
  };

  const tabs: Array<{
    id: AdminTabId;
    label: string;
    icon: typeof BarChart3;
    badgeCount?: number;
  }> = [
    { id: 'estatisticas', label: 'Estatísticas', icon: BarChart3 },
    { id: 'comunicados', label: 'Banners & Modais', icon: LayoutTemplate },
    { id: 'mural', label: 'Mural Geral', icon: Megaphone },
    { id: 'gremio', label: 'Grêmio', icon: Award },
    {
      id: 'solicitacoes',
      label: 'Solicitações',
      icon: Inbox,
      badgeCount: pendingCount,
    },
    { id: 'financiamento', label: 'Financiamento', icon: Coins },
    { id: 'sistema', label: 'Saúde & Segurança', icon: ShieldAlert },
  ];

  return (
    <div className="w-full animate-in fade-in slide-in-from-bottom-4 duration-700">
      <header className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
            Painel do Administrador Geral
          </h1>
          <p className="text-slate-500 dark:text-slate-400">
            QG do Sistema. Acesso restrito à diretoria e administração da plataforma.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/app/admin-turmas')}
          className="px-6 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-primary/30 text-slate-900 dark:text-white rounded-xl shadow-lg shadow-slate-200/50 dark:shadow-none hover:shadow-primary/20 font-bold transition-all hover:scale-105 active:scale-95 flex items-center justify-center gap-3 group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-colors">
            <LayoutGrid className="w-4 h-4" />
          </div>
          <span>Gerenciar Turmas</span>
        </button>
      </header>

      {/* Navegação por Abas */}
      <div className="mb-8">
        <div
          role="tablist"
          aria-label="Seções do Painel Administrativo"
          className="glass-panel p-1.5 rounded-2xl flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        >
          {tabs.map(({ id, label, icon: Icon, badgeCount }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectTab(id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-primary text-white shadow-md shadow-primary/20'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
                {badgeCount !== undefined && badgeCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black leading-none ${
                      isActive
                        ? 'bg-white text-primary'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Conteúdo da Aba Ativa */}
      <div key={activeTab} role="tabpanel" className="animate-in fade-in duration-200">
        {activeTab === 'estatisticas' && <AdminStatsSection />}
        {activeTab === 'comunicados' && <AnnouncementManagementSection />}
        {activeTab === 'mural' && <MuralManagementSection />}
        {activeTab === 'gremio' && <GremioAdminSection />}
        {activeTab === 'solicitacoes' && <PendingRequestsSection />}
        {activeTab === 'financiamento' && <FundingSection />}
        {activeTab === 'sistema' && <SystemHealthSection />}
      </div>
    </div>
  );
}
