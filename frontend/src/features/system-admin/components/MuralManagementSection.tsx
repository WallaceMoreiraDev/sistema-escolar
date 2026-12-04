import { useState, useEffect } from 'react';
import {
  Megaphone,
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Paperclip,
  Link2,
} from 'lucide-react';
import { useNotices, useDeleteNotice } from '../../mural/hooks/useNotices';
import { NoticeDTO } from '@shared/types';
import { getNoticeTypeConfig } from '../../mural/utils/noticeUtils';
import { ConfirmModal } from '../../../components/ui/ConfirmModal';
import { NoticeFormModal } from './NoticeFormModal';

export function MuralManagementSection() {
  const [page, setPage] = useState(1);
  const {
    data: response,
    isLoading,
    isError,
    isPlaceholderData,
  } = useNotices(page);
  const deleteMutation = useDeleteNotice();

  const notices = response?.data || [];
  const paginationTotalPages = response?.meta?.pagination?.totalPages;
  const totalPages = paginationTotalPages || 1;
  const isPageLoading = isLoading || isPlaceholderData;

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<NoticeDTO | null>(null);
  const [noticeToDelete, setNoticeToDelete] = useState<NoticeDTO | null>(null);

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

  const handleEdit = (notice: NoticeDTO) => {
    setEditingNotice(notice);
    setIsModalOpen(true);
  };

  const handleCreate = () => {
    setEditingNotice(null);
    setIsModalOpen(true);
  };

  const confirmDelete = () => {
    if (noticeToDelete) {
      deleteMutation.mutate(noticeToDelete.id, {
        onSuccess: () => setNoticeToDelete(null),
      });
    }
  };

  return (
    <section className="pt-8 mt-8 border-t border-slate-200 dark:border-slate-800">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Gestão do Mural Geral
            </h2>
            <p className="text-sm text-slate-500">
              Gerencie avisos globais que aparecem para todos os alunos da plataforma.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleCreate}
          className="px-5 py-2.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 shadow-sm text-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nova Postagem
        </button>
      </div>

      <div className="w-full">
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-xs">
                <tr>
                  <th className="px-6 py-4 w-2/5">Aviso</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Recursos</th>
                  <th className="px-6 py-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                {isPageLoading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <tr key={`skeleton-${i}`} className="animate-pulse">
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-2">
                          <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                          <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-1/4" />
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded-full w-20" />
                      </td>
                      <td className="px-6 py-4">
                        <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded-md w-24" />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <div className="w-8 h-8 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                          <div className="w-8 h-8 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                        </div>
                      </td>
                    </tr>
                  ))
                ) : isError ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-red-500 font-bold">
                      Erro ao carregar avisos do mural.
                    </td>
                  </tr>
                ) : notices.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-slate-500 font-medium">
                      Nenhum aviso publicado.
                    </td>
                  </tr>
                ) : (
                  notices.map((notice) => {
                    const typeConfig = getNoticeTypeConfig(notice.badgeDestaque);
                    const anexosCount =
                      notice.anexos && notice.anexos.length > 0
                        ? notice.anexos.length
                        : notice.imagemUrl
                        ? 1
                        : 0;
                    const linksCount = notice.links ? notice.links.length : 0;

                    return (
                      <tr
                        key={notice.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/20 transition-colors"
                      >
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-900 dark:text-white line-clamp-1 mb-1">
                              {notice.titulo}
                            </span>
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              <span>{notice.remetente}</span>
                              <span>•</span>
                              <span>
                                {new Date(notice.dataPostagem).toLocaleDateString('pt-BR')}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest ${typeConfig.badgeClass}`}
                          >
                            {notice.badgeDestaque}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2 flex-wrap">
                            {linksCount > 0 && (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 text-xs font-semibold"
                                title={`${linksCount} link(s) institucional(is)`}
                              >
                                <Link2 className="w-3 h-3" />
                                {linksCount} {linksCount === 1 ? 'link' : 'links'}
                              </span>
                            )}
                            {anexosCount > 0 && (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 text-xs font-semibold"
                                title={`${anexosCount} ${anexosCount === 1 ? 'anexo físico' : 'anexos físicos'}`}
                              >
                                <Paperclip className="w-3 h-3" />
                                {anexosCount} {anexosCount === 1 ? 'anexo' : 'anexos'}
                              </span>
                            )}
                            {linksCount === 0 && anexosCount === 0 && (
                              <span className="text-xs text-slate-400">-</span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleEdit(notice)}
                              className="p-2 text-slate-400 hover:text-primary transition-colors bg-white dark:bg-slate-800 shadow-sm rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                              title="Editar Aviso"
                              aria-label="Editar Aviso"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setNoticeToDelete(notice)}
                              disabled={
                                deleteMutation.isPending && noticeToDelete?.id === notice.id
                              }
                              className="p-2 text-slate-400 hover:text-red-500 transition-colors bg-white dark:bg-slate-800 shadow-sm rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-50 inline-flex items-center justify-center cursor-pointer"
                              title="Remover Aviso"
                              aria-label="Remover Aviso"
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

          {/* Paginação Real de 5 em 5 itens (GEMINI.md Seção 5) */}
          {totalPages > 1 && !isLoading && !isError && (
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/30">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1 || isPlaceholderData}
                className="px-4 py-2 text-sm font-bold text-slate-600 dark:text-slate-400 disabled:opacity-30 disabled:cursor-not-allowed hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Anterior
              </button>

              <span className="text-sm font-bold text-slate-500">
                Página <span className="text-slate-900 dark:text-white">{page}</span> de{' '}
                {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages || isPlaceholderData}
                className="px-4 py-2 text-sm font-bold text-slate-600 dark:text-slate-400 disabled:opacity-30 disabled:cursor-not-allowed hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                Próxima
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      <NoticeFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        noticeToEdit={editingNotice}
      />

      <ConfirmModal
        isOpen={!!noticeToDelete}
        title="Remover Aviso"
        message={`Tem certeza que deseja remover o aviso "${noticeToDelete?.titulo}"? Esta ação é irreversível e removerá todos os anexos associados.`}
        confirmText="Sim, Remover"
        cancelText="Cancelar"
        isDestructive={true}
        isLoading={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setNoticeToDelete(null)}
      />
    </section>
  );
}
