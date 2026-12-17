import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  LayoutGrid,
  Megaphone,
  RefreshCw,
  Shield,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { useGremioProfile } from './hooks/useGremio';
import { GremioIdentityTab } from './components/management/GremioIdentityTab';
import { GremioBlocksTab } from './components/management/GremioBlocksTab';
import { GremioRolesTab } from './components/management/GremioRolesTab';
import { GremioMembersTab } from './components/management/GremioMembersTab';
import { GremioNoticesTab } from './components/management/GremioNoticesTab';

type ManagementSubTab = 'identidade' | 'blocos' | 'cargos' | 'membros' | 'avisos';

type PendingNavigationTarget =
  | { type: 'tab'; tab: ManagementSubTab }
  | { type: 'back' };

/**
 * Página dedicada e protegida para gerenciamento do Espaço do Grêmio (`/app/mural/gremio/painel`).
 * Substitui o antigo `GremioManagementModal` (STYLEGUIDE.md: CRUDs/uploads com múltiplas abas em rota dedicada),
 * com dirty guard via `ConfirmModal` e controle granular por permissão.
 */
export function GremioManagementPage() {
  const navigate = useNavigate();
  const { data: gremio, isLoading, isError, refetch } = useGremioProfile();

  const availableTabs = useMemo(() => {
    if (!gremio) return [];
    const { minhasPermissoes } = gremio;
    const tabs: Array<{ id: ManagementSubTab; label: string; icon: typeof Award }> = [];

    if (minhasPermissoes.podeEditarPerfil) {
      tabs.push({ id: 'identidade', label: 'Identidade', icon: Award });
      tabs.push({ id: 'blocos', label: 'Blocos', icon: LayoutGrid });
    }
    if (minhasPermissoes.podeGerenciarMembros) {
      tabs.push({ id: 'cargos', label: 'Cargos', icon: Shield });
      tabs.push({ id: 'membros', label: 'Membros', icon: Users });
    }
    if (minhasPermissoes.podePublicarAvisos) {
      tabs.push({ id: 'avisos', label: 'Avisos', icon: Megaphone });
    }
    return tabs;
  }, [gremio]);

  const [activeTab, setActiveTab] = useState<ManagementSubTab>('identidade');
  const [dirtyTabs, setDirtyTabs] = useState<Record<ManagementSubTab, boolean>>({
    identidade: false,
    blocos: false,
    cargos: false,
    membros: false,
    avisos: false,
  });
  const [pendingNav, setPendingNav] = useState<PendingNavigationTarget | null>(null);

  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.some((t) => t.id === activeTab)) {
      setActiveTab(availableTabs[0].id);
    }
  }, [availableTabs, activeTab]);

  const isCurrentTabDirty = dirtyTabs[activeTab];

  // Proteção opcional contra fechamento/reload da aba do navegador com alterações não salvas
  useEffect(() => {
    if (!isCurrentTabDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isCurrentTabDirty]);

  const handleIdentityDirtyChange = useCallback((dirty: boolean) => {
    setDirtyTabs((prev) => (prev.identidade === dirty ? prev : { ...prev, identidade: dirty }));
  }, []);

  const handleBlocksDirtyChange = useCallback((dirty: boolean) => {
    setDirtyTabs((prev) => (prev.blocos === dirty ? prev : { ...prev, blocos: dirty }));
  }, []);

  const handleSelectTab = (nextTab: ManagementSubTab) => {
    if (nextTab === activeTab) return;
    if (isCurrentTabDirty) {
      setPendingNav({ type: 'tab', tab: nextTab });
      return;
    }
    setActiveTab(nextTab);
  };

  const handleBackToGremio = () => {
    if (isCurrentTabDirty) {
      setPendingNav({ type: 'back' });
      return;
    }
    navigate('/app/mural?tab=gremio');
  };

  const handleConfirmDiscard = () => {
    const target = pendingNav;
    setPendingNav(null);
    setDirtyTabs((prev) => ({ ...prev, [activeTab]: false }));
    if (target?.type === 'tab') {
      setActiveTab(target.tab);
    } else if (target?.type === 'back') {
      navigate('/app/mural?tab=gremio');
    }
  };

  if (isLoading) {
    return (
      <div className="w-full max-w-4xl mx-auto space-y-6 animate-pulse">
        <div className="h-14 w-64 rounded-2xl bg-muted/60" />
        <div className="h-12 w-full rounded-2xl bg-muted/60" />
        <div className="glass-card p-6 h-80 rounded-3xl" />
      </div>
    );
  }

  if (isError || !gremio) {
    return (
      <div className="w-full max-w-2xl mx-auto glass-card p-8 rounded-3xl text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-extrabold text-foreground">
          Não foi possível carregar o Painel do Grêmio
        </h1>
        <p className="text-xs text-muted-foreground">
          Verifique sua conexão e tente novamente.
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/app/mural?tab=gremio')}
            className="px-4 py-2 rounded-xl border border-border text-xs font-bold text-foreground hover:bg-muted/60 cursor-pointer"
          >
            Voltar ao Mural
          </button>
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Tentar novamente</span>
          </button>
        </div>
      </div>
    );
  }

  if (availableTabs.length === 0) {
    return (
      <div className="w-full max-w-2xl mx-auto glass-card p-8 rounded-3xl text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-extrabold text-foreground">Acesso Restrito</h1>
        <p className="text-xs text-muted-foreground">
          Você não possui permissão de gerenciamento no Espaço do Grêmio.
        </p>
        <button
          type="button"
          onClick={() => navigate('/app/mural?tab=gremio')}
          className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold cursor-pointer"
        >
          Voltar para o Grêmio
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Cabeçalho */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleBackToGremio}
            className="p-2.5 rounded-xl bg-card/80 border border-border text-foreground hover:bg-muted/60 transition-colors cursor-pointer shrink-0"
            aria-label="Voltar para o Espaço do Grêmio"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold text-foreground truncate">Painel do Grêmio</h1>
            <p className="text-xs text-muted-foreground truncate">
              Personalize identidade visual, blocos, diretoria e comunicados de {gremio.nome}.
            </p>
          </div>
        </div>
      </header>

      {/* Sub-abas horizontais (máx. 5 conforme STYLEGUIDE.md) */}
      <div className="glass-panel p-1.5 rounded-2xl flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {availableTabs.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectTab(id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors duration-150 cursor-pointer shrink-0 ${
                isActive
                  ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/20'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
              {dirtyTabs[id] && (
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isActive ? 'bg-primary-foreground' : 'bg-amber-500'
                  }`}
                  aria-label="Alterações não salvas"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Conteúdo da sub-aba */}
      <div className="glass-panel p-5 sm:p-6 rounded-3xl border border-border/80">
        {activeTab === 'identidade' && (
          <GremioIdentityTab gremio={gremio} onDirtyChange={handleIdentityDirtyChange} />
        )}
        {activeTab === 'blocos' && (
          <GremioBlocksTab gremio={gremio} onDirtyChange={handleBlocksDirtyChange} />
        )}
        {activeTab === 'cargos' && <GremioRolesTab gremio={gremio} />}
        {activeTab === 'membros' && <GremioMembersTab gremio={gremio} />}
        {activeTab === 'avisos' && <GremioNoticesTab />}
      </div>

      <ConfirmModal
        isOpen={Boolean(pendingNav)}
        title="Alterações não salvas"
        message="Você possui alterações não salvas nesta aba. Deseja descartá-las e sair?"
        confirmText="Descartar alterações"
        cancelText="Continuar editando"
        isDestructive
        onConfirm={handleConfirmDiscard}
        onCancel={() => setPendingNav(null)}
      />
    </div>
  );
}
