import { useState, useEffect } from 'react';
import { Outlet, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Link2,
  Megaphone,
  Paperclip,
  Sparkles,
  Vote,
} from 'lucide-react';
import { useNotices } from './hooks/useNotices';
import { getNoticeTypeConfig, getSenderIcon } from './utils/noticeUtils';
import { NoticeDTO } from '@shared/types';
import { useAuth } from '@/features/auth/contexts/AuthContext';
import { useGremioProfile } from '@/features/gremio/hooks/useGremio';
import { GremioSpaceTab } from '@/features/gremio/components/GremioSpaceTab';

type MuralTabId = 'avisos' | 'gremio' | 'enquetes';

function resolveMuralTab(raw: string | null): MuralTabId {
  if (raw === 'gremio' || raw === 'enquetes' || raw === 'avisos') {
    return raw;
  }
  return 'avisos';
}

export function MuralPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { userProfile } = useAuth();
  const [page, setPage] = useState(1);

  const activeTab = resolveMuralTab(searchParams.get('tab'));

  const { data: gremio, isLoading: isLoadingGremio } = useGremioProfile();

  const canAccessGremioDraft = Boolean(
    userProfile?.role === 'ADMIN' ||
      gremio?.minhasPermissoes.isLiderPrincipal ||
      gremio?.minhasPermissoes.podeEditarPerfil ||
      gremio?.minhasPermissoes.podePublicarAvisos ||
      gremio?.minhasPermissoes.podeGerenciarMembros ||
      gremio?.minhasPermissoes.podeCriarEnquetes
  );

  const showGremioTab = Boolean(gremio && (gremio.ativo || canAccessGremioDraft));

  const {
    data: response,
    isLoading,
    isError,
    isPlaceholderData,
  } = useNotices(page, 'todos');

  const notices = response?.data || [];
  const paginationTotalPages = response?.meta?.pagination?.totalPages;
  const totalPages = paginationTotalPages || 1;
  const isPageLoading = isLoading || isPlaceholderData;

  useEffect(() => {
    if (
      !isLoading &&
      !isPlaceholderData &&
      paginationTotalPages !== undefined &&
      page > paginationTotalPages &&
      paginationTotalPages > 0
    ) {
      setPage(paginationTotalPages);
    }
  }, [isLoading, isPlaceholderData, paginationTotalPages, page]);

  useEffect(() => {
    if (!isLoadingGremio && activeTab === 'gremio' && !showGremioTab) {
      const next = new URLSearchParams(searchParams);
      next.set('tab', 'avisos');
      setSearchParams(next, { replace: true });
    }
  }, [isLoadingGremio, activeTab, showGremioTab, searchParams, setSearchParams]);

  const handleSelectTab = (tabId: MuralTabId) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    setSearchParams(next, { replace: true });
  };

  const tabs: Array<{ id: MuralTabId; label: string; icon: typeof Megaphone }> = [
    { id: 'avisos', label: 'Mural', icon: Megaphone },
    ...(showGremioTab
      ? [{ id: 'gremio' as const, label: gremio?.nome || 'Grêmio', icon: Award }]
      : []),
    { id: 'enquetes', label: 'Enquetes', icon: Vote },
  ];

  const featuredNotice = page === 1 && notices.length > 0 ? notices[0] : null;
  const feedNotices = page === 1 && notices.length > 0 ? notices.slice(1) : notices;

  return (
    <>
      <div className="w-full animate-in fade-in slide-in-from-bottom-4 duration-700">
        <header className="mb-6 flex flex-col gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">
              Mural &amp; Comunidade
            </h1>
            <p className="text-muted-foreground text-sm sm:text-base">
              Comunicados oficiais da escola, espaço do Grêmio e votações estudantis.
            </p>
          </div>

          {/* Navegação por Abas Limpas */}
          <div
            role="tablist"
            aria-label="Seções do Mural"
            className="glass-panel p-1.5 rounded-2xl inline-flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto no-scrollbar self-start"
          >
            {tabs.map(({ id, label, icon: Icon }) => {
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
                      : 'text-muted-foreground hover:bg-slate-100/80 dark:hover:bg-slate-800/80 hover:text-foreground'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </header>

        <div className="max-w-4xl mx-auto">
          {activeTab === 'avisos' && (
            <div className="space-y-6">
              {isPageLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={`sk-mural-${i}`}
                    className="glass-card p-6 rounded-2xl relative overflow-hidden animate-pulse"
                  >
                    <div className="absolute top-0 left-0 w-1 h-full bg-slate-200 dark:bg-slate-800" />
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-800" />
                        <div className="space-y-2">
                          <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-24" />
                          <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-16" />
                        </div>
                      </div>
                      <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded-full w-20" />
                    </div>
                    <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-3/4 mb-3" />
                    <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-full mb-2" />
                    <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-2/3" />
                  </div>
                ))
              ) : isError ? (
                <div className="glass-card p-8 rounded-2xl text-center text-destructive font-bold">
                  Erro ao carregar avisos do mural.
                </div>
              ) : notices.length === 0 ? (
                <div className="glass-card p-10 rounded-2xl text-center text-muted-foreground font-bold">
                  Nenhum aviso no mural no momento.
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Hero Card de Destaque (Aviso mais recente da Página 1) */}
                  {featuredNotice && (() => {
                    const typeConfig = getNoticeTypeConfig(featuredNotice.badgeDestaque);
                    const icon = getSenderIcon(featuredNotice.remetente);
                    const hasLinks = featuredNotice.links && featuredNotice.links.length > 0;
                    const attachmentsCount =
                      featuredNotice.anexos && featuredNotice.anexos.length > 0
                        ? featuredNotice.anexos.length
                        : featuredNotice.imagemUrl
                        ? 1
                        : 0;
                    const hasLegacyImage =
                      (!featuredNotice.anexos || featuredNotice.anexos.length === 0) &&
                      Boolean(featuredNotice.imagemUrl);

                    return (
                      <article
                        onClick={() => navigate(`aviso/${featuredNotice.id}`)}
                        className="glass-panel p-6 sm:p-8 rounded-3xl relative overflow-hidden cursor-pointer hover:shadow-xl hover:-translate-y-0.5 transition-all group border border-primary/20"
                      >
                        <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-primary/15 blur-3xl pointer-events-none" />
                        <div className={`absolute top-0 left-0 w-1.5 h-full ${typeConfig.borderClass}`} />

                        <div className="relative flex flex-wrap items-center justify-between gap-3 mb-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-2xl flex items-center justify-center bg-primary/10 text-primary shrink-0">
                              {icon}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-primary">
                                  <Sparkles className="w-3 h-3" />
                                  <span>Destaque Recente</span>
                                </span>
                              </div>
                              <p className="text-sm font-bold text-foreground truncate">
                                {featuredNotice.remetente} ·{' '}
                                <span className="text-xs font-medium text-muted-foreground">
                                  {new Date(featuredNotice.dataPostagem).toLocaleDateString('pt-BR')}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {attachmentsCount > 0 && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 text-primary text-xs font-semibold">
                                <Paperclip className="w-3.5 h-3.5" />
                                <span>
                                  {attachmentsCount} {attachmentsCount === 1 ? 'anexo' : 'anexos'}
                                </span>
                              </span>
                            )}
                            <span
                              className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${typeConfig.badgeClass}`}
                            >
                              {featuredNotice.badgeDestaque}
                            </span>
                          </div>
                        </div>

                        <h2 className="relative text-2xl sm:text-3xl font-extrabold text-foreground mb-3 leading-tight group-hover:text-primary transition-colors">
                          {featuredNotice.titulo}
                        </h2>

                        {hasLegacyImage && featuredNotice.imagemUrl && (
                          <div className="relative my-4 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-background/50 p-2 flex items-center justify-center">
                            <img
                              src={featuredNotice.imagemUrl}
                              alt={featuredNotice.titulo}
                              className="max-h-72 sm:max-h-96 w-auto h-auto max-w-full object-contain rounded-xl group-hover:scale-[1.01] transition-transform duration-300"
                              loading="lazy"
                            />
                          </div>
                        )}

                        <p className="relative text-muted-foreground text-sm sm:text-base leading-relaxed line-clamp-3">
                          {featuredNotice.mensagem}
                        </p>

                        {hasLinks && (
                          <div className="relative flex items-center gap-2 mt-5 pt-4 border-t border-slate-200/60 dark:border-slate-800/60 flex-wrap">
                            {featuredNotice.links.map((link, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-primary/10 text-primary border border-primary/20 max-w-[240px]"
                              >
                                <Link2 className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{link.titulo}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })()}

                  {/* Demais Comunicados */}
                  {feedNotices.map((notice: NoticeDTO) => {
                    const typeConfig = getNoticeTypeConfig(notice.badgeDestaque);
                    const icon = getSenderIcon(notice.remetente);
                    const hasLinks = notice.links && notice.links.length > 0;
                    const attachmentsCount =
                      notice.anexos && notice.anexos.length > 0
                        ? notice.anexos.length
                        : notice.imagemUrl
                        ? 1
                        : 0;
                    const hasLegacyImage =
                      (!notice.anexos || notice.anexos.length === 0) && Boolean(notice.imagemUrl);

                    return (
                      <article
                        key={notice.id}
                        onClick={() => navigate(`aviso/${notice.id}`)}
                        className="glass-card p-6 rounded-2xl relative overflow-hidden cursor-pointer group"
                      >
                        <div className={`absolute top-0 left-0 w-1 h-full ${typeConfig.borderClass}`} />

                        <div className="flex justify-between items-start gap-2 mb-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 shrink-0">
                              {icon}
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-bold text-foreground group-hover:text-primary transition-colors truncate">
                                {notice.remetente}
                              </h3>
                              <p className="text-xs text-muted-foreground">
                                {new Date(notice.dataPostagem).toLocaleDateString('pt-BR')}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                            {attachmentsCount > 0 && (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[11px] font-semibold"
                                title={`${attachmentsCount} ${attachmentsCount === 1 ? 'anexo físico' : 'anexos físicos'}`}
                              >
                                <Paperclip className="w-3 h-3 shrink-0" />
                                <span>
                                  {attachmentsCount} {attachmentsCount === 1 ? 'anexo' : 'anexos'}
                                </span>
                              </span>
                            )}
                            <span
                              className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${typeConfig.badgeClass}`}
                            >
                              {notice.badgeDestaque}
                            </span>
                          </div>
                        </div>

                        <h2 className="text-xl font-bold text-foreground mb-2 leading-snug">
                          {notice.titulo}
                        </h2>

                        {hasLegacyImage && notice.imagemUrl && (
                          <div className="my-3 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-background/40 p-2 flex items-center justify-center">
                            <img
                              src={notice.imagemUrl}
                              alt={notice.titulo}
                              className="max-h-64 sm:max-h-80 w-auto h-auto max-w-full object-contain rounded-xl shadow-xs group-hover:scale-[1.01] transition-transform duration-300"
                              loading="lazy"
                            />
                          </div>
                        )}

                        <p className="text-muted-foreground line-clamp-2 text-sm leading-relaxed">
                          {notice.mensagem}
                        </p>

                        {hasLinks && (
                          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-200/50 dark:border-slate-800/60 flex-wrap">
                            {notice.links.map((link, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-primary/10 text-primary border border-primary/20 max-w-[220px]"
                              >
                                <Link2 className="w-3 h-3 shrink-0" />
                                <span className="truncate">{link.titulo}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Paginação Real mantida estável durante a troca de página (GEMINI.md Seção 5: 5 itens) */}
              {totalPages > 1 && !isLoading && !isError && (
                <div className="p-4 flex justify-between items-center glass rounded-2xl">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1 || isPlaceholderData}
                    className="px-4 py-2 text-sm font-bold text-muted-foreground disabled:opacity-30 disabled:cursor-not-allowed hover:text-foreground transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Anterior
                  </button>

                  <span className="text-sm font-bold text-muted-foreground">
                    Página <span className="text-foreground">{page}</span> de {totalPages}
                  </span>

                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages || isPlaceholderData}
                    className="px-4 py-2 text-sm font-bold text-muted-foreground disabled:opacity-30 disabled:cursor-not-allowed hover:text-foreground transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    Próxima
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'gremio' && gremio && <GremioSpaceTab gremio={gremio} />}

          {activeTab === 'enquetes' && (
            <div className="glass-panel rounded-3xl p-8 sm:p-12 text-center relative overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="absolute -top-24 -right-24 w-56 h-56 rounded-full bg-primary/15 blur-3xl pointer-events-none" />
              <div className="relative max-w-md mx-auto space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
                  <Vote className="w-7 h-7" />
                </div>
                <h2 className="text-xl font-extrabold text-foreground">
                  Enquetes Oficiais em Preparação
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Em breve você poderá participar das votações oficiais do Grêmio, da sua turma e da escola diretamente por aqui com resultado imparcial e notificações em tempo real.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <Outlet />
    </>
  );
}
