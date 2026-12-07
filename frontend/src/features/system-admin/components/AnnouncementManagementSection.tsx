import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutTemplate,
  Link2,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  AnnouncementAudience,
  AnnouncementStyle,
  PlatformAnnouncementDTO,
} from '@shared/types';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import {
  useAdminAnnouncements,
  useDeleteAnnouncement,
  useUpdateAnnouncement,
} from '../hooks/usePlatformAnnouncements';
import { AnnouncementFormModal } from './AnnouncementFormModal';

const AUDIENCE_LABELS: Record<AnnouncementAudience, string> = {
  TODOS: 'Todos os alunos',
  COM_TURMA: 'Apenas com turma',
  SEM_TURMA: 'Apenas sem turma',
  APENAS_LIDERES: 'Apenas líderes',
  TURMA_ESPECIFICA: 'Turma específica',
};

const STYLE_CONFIG: Record<AnnouncementStyle, { label: string; badgeClass: string }> = {
  info: {
    label: 'Info',
    badgeClass:
      'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  },
  destaque: {
    label: 'Destaque',
    badgeClass:
      'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  },
  alerta: {
    label: 'Alerta',
    badgeClass:
      'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  },
};

function getAnnouncementStatusBadge(item: PlatformAnnouncementDTO): {
  label: string;
  badgeClass: string;
  isExpired: boolean;
} {
  const isExpired = Boolean(
    item.expiraEm && new Date(item.expiraEm).getTime() <= Date.now()
  );

  if (!item.ativo) {
    return {
      label: 'Pausado',
      badgeClass:
        'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
      isExpired,
    };
  }

  if (isExpired) {
    return {
      label: 'Expirado',
      badgeClass:
        'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
      isExpired: true,
    };
  }

  return {
    label: 'Ativo',
    badgeClass:
      'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    isExpired: false,
  };
}

function formatExpirationLabel(expiraEm: string | null, isExpired: boolean): string | null {
  if (!expiraEm) return null;
  const date = new Date(expiraEm);
  if (Number.isNaN(date.getTime())) return null;

  const formatted = date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  return isExpired ? `Expirou em ${formatted}` : `Expira em ${formatted}`;
}

/**
 * Seção de gestão CMS de Banners e Modais dinâmicos no Painel do Admin Geral.
 * Paginação padronizada de 5 em 5 itens com placeholderData + Skeleton Loader.
 */
export function AnnouncementManagementSection() {
  const [page, setPage] = useState(1);
  const {
    data: response,
    isLoading,
    isError,
    isPlaceholderData,
  } = useAdminAnnouncements(page, 5);
  const updateMutation = useUpdateAnnouncement();
  const deleteMutation = useDeleteAnnouncement();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] =
    useState<PlatformAnnouncementDTO | null>(null);
  const [announcementToDelete, setAnnouncementToDelete] =
    useState<PlatformAnnouncementDTO | null>(null);

  const announcements = response?.data ?? [];
  const totalPages = response?.meta?.pagination?.totalPages || 1;
  const isPageLoading = isLoading || isPlaceholderData;

  const handleOpenCreate = () => {
    setEditingAnnouncement(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: PlatformAnnouncementDTO) => {
    setEditingAnnouncement(item);
    setIsModalOpen(true);
  };

  const handleToggleActive = (item: PlatformAnnouncementDTO) => {
    updateMutation.mutate({
      id: item.id,
      payload: { ativo: !item.ativo },
    });
  };

  const handleConfirmDelete = () => {
    if (!announcementToDelete) return;
    const isLastItemOnPage = announcements.length === 1 && page > 1;
    deleteMutation.mutate(announcementToDelete.id, {
      onSuccess: () => {
        setAnnouncementToDelete(null);
        if (isLastItemOnPage) {
          setPage((p) => Math.max(1, p - 1));
        }
      },
    });
  };

  return (
    <section className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <LayoutTemplate className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Banners e Modais Dinâmicos
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Publique avisos segmentados no Dashboard ou em modais sem precisar alterar código.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="px-5 py-2.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 rounded-xl font-bold inline-flex items-center justify-center gap-2 transition-all active:scale-95 shadow-sm text-sm cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Comunicado</span>
        </button>
      </div>

      {/* Tabela Desktop + Cards Mobile */}
      <div className="glass-card overflow-hidden">
        {/* Tabela Desktop */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-xs">
              <tr>
                <th className="px-6 py-4 w-2/5">Comunicado</th>
                <th className="px-4 py-4">Público-Alvo</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
              {isPageLoading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={`ann-sk-${idx}`} className="animate-pulse">
                    <td className="px-6 py-4 space-y-2">
                      <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                      <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-1/3" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded-full w-28" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded-full w-20" />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex gap-2">
                        <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-800" />
                        <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-800" />
                        <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-800" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : isError ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-rose-500 font-bold">
                    Erro ao carregar comunicados da plataforma.
                  </td>
                </tr>
              ) : announcements.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-slate-500 dark:text-slate-400 font-medium">
                    Nenhum banner ou modal cadastrado ainda. Clique em &quot;Novo Comunicado&quot; para criar.
                  </td>
                </tr>
              ) : (
                announcements.map((item) => {
                  const styleCfg = STYLE_CONFIG[item.estilo];
                  const statusCfg = getAnnouncementStatusBadge(item);
                  const expirationText = formatExpirationLabel(
                    item.expiraEm,
                    statusCfg.isExpired
                  );

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {item.tipo}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${styleCfg.badgeClass}`}
                          >
                            {styleCfg.label}
                          </span>
                          {item.ctaLabel && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-primary/10 text-primary">
                              <Link2 className="w-2.5 h-2.5" />
                              {item.ctaLabel}
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-slate-900 dark:text-white line-clamp-1">
                          {item.titulo}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                          {item.mensagem}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                          {AUDIENCE_LABELS[item.publicoAlvo]}
                        </span>
                        {item.publicoAlvo === 'TURMA_ESPECIFICA' && item.turmaNome && (
                          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                            {item.turmaNome}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusCfg.badgeClass}`}
                        >
                          {statusCfg.label}
                        </span>
                        {expirationText && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{expirationText}</span>
                          </p>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(item)}
                            disabled={updateMutation.isPending}
                            className={`p-2 transition-colors bg-white dark:bg-slate-800 shadow-sm rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-50 cursor-pointer ${
                              item.ativo
                                ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15'
                                : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/15'
                            }`}
                            title={item.ativo ? 'Pausar comunicado' : 'Ativar comunicado'}
                            aria-label={item.ativo ? 'Pausar comunicado' : 'Ativar comunicado'}
                          >
                            {item.ativo ? (
                              <PauseCircle className="w-4 h-4" />
                            ) : (
                              <PlayCircle className="w-4 h-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="p-2 text-slate-500 dark:text-slate-300 hover:text-primary transition-colors bg-white dark:bg-slate-800 shadow-sm rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                            title="Editar comunicado"
                            aria-label="Editar comunicado"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setAnnouncementToDelete(item)}
                            disabled={
                              deleteMutation.isPending &&
                              announcementToDelete?.id === item.id
                            }
                            className="p-2 text-slate-500 dark:text-slate-300 hover:text-rose-500 transition-colors bg-white dark:bg-slate-800 shadow-sm rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-50 cursor-pointer"
                            title="Excluir comunicado"
                            aria-label="Excluir comunicado"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Cards Mobile */}
        <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/60">
          {isPageLoading ? (
            Array.from({ length: 3 }).map((_, idx) => (
              <div key={`ann-mob-sk-${idx}`} className="p-4 space-y-3 animate-pulse">
                <div className="flex gap-2">
                  <div className="h-5 w-16 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-5 w-16 rounded bg-slate-200 dark:bg-slate-800" />
                </div>
                <div className="h-5 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-full rounded bg-slate-200/70 dark:bg-slate-800/70" />
              </div>
            ))
          ) : isError ? (
            <div className="p-6 text-center text-sm font-bold text-rose-500">
              Erro ao carregar comunicados da plataforma.
            </div>
          ) : announcements.length === 0 ? (
            <div className="p-8 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
              Nenhum banner ou modal cadastrado ainda.
            </div>
          ) : (
            announcements.map((item) => {
              const styleCfg = STYLE_CONFIG[item.estilo];
              const statusCfg = getAnnouncementStatusBadge(item);
              const expirationText = formatExpirationLabel(
                item.expiraEm,
                statusCfg.isExpired
              );

              return (
                <div key={item.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {item.tipo}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${styleCfg.badgeClass}`}
                      >
                        {styleCfg.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${statusCfg.badgeClass}`}
                      >
                        {statusCfg.label}
                      </span>
                    </div>
                  </div>

                  <div>
                    <p className="font-bold text-slate-900 dark:text-white text-sm">
                      {item.titulo}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                      {item.mensagem}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-200">
                      {AUDIENCE_LABELS[item.publicoAlvo]}
                      {item.publicoAlvo === 'TURMA_ESPECIFICA' && item.turmaNome
                        ? ` • ${item.turmaNome}`
                        : ''}
                    </span>
                    {expirationText && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {expirationText}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(item)}
                      disabled={updateMutation.isPending}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {item.ativo ? (
                        <>
                          <PauseCircle className="w-3.5 h-3.5 text-amber-500" />
                          <span>Pausar</span>
                        </>
                      ) : (
                        <>
                          <PlayCircle className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Ativar</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(item)}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-primary cursor-pointer"
                      aria-label="Editar comunicado"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnnouncementToDelete(item)}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-rose-500 cursor-pointer"
                      aria-label="Excluir comunicado"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Paginação (5 itens por página) */}
        {totalPages > 1 && !isLoading && !isError && (
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/30">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1 || isPlaceholderData}
              className="px-4 py-2 text-sm font-bold text-slate-600 dark:text-slate-400 disabled:opacity-30 disabled:cursor-not-allowed hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Anterior</span>
            </button>

            <span className="text-sm font-bold text-slate-500 dark:text-slate-400">
              Página <span className="text-slate-900 dark:text-white">{page}</span> de{' '}
              {totalPages}
            </span>

            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages || isPlaceholderData}
              className="px-4 py-2 text-sm font-bold text-slate-600 dark:text-slate-400 disabled:opacity-30 disabled:cursor-not-allowed hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span>Próxima</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {isModalOpen && (
        <AnnouncementFormModal
          key={editingAnnouncement?.id ?? 'new'}
          onClose={() => setIsModalOpen(false)}
          announcementToEdit={editingAnnouncement}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(announcementToDelete)}
        title="Excluir Comunicado"
        message={`Tem certeza que deseja excluir "${announcementToDelete?.titulo}"? Esta ação não pode ser desfeita.`}
        confirmText="Sim, Excluir"
        cancelText="Cancelar"
        isDestructive={true}
        isLoading={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setAnnouncementToDelete(null)}
      />
    </section>
  );
}
