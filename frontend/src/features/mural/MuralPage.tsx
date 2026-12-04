import { useState, useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Link2, Paperclip } from 'lucide-react';
import { useNotices } from './hooks/useNotices';
import { getNoticeTypeConfig, getSenderIcon } from './utils/noticeUtils';
import { NoticeDTO } from '@shared/types';

export function MuralPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const {
    data: response,
    isLoading,
    isError,
    isPlaceholderData,
  } = useNotices(page);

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

  return (
    <>
      <div className="w-full animate-in fade-in slide-in-from-bottom-4 duration-700">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-foreground">Mural Geral</h1>
          <p className="text-muted-foreground">Avisos da diretoria e comunicados institucionais.</p>
        </header>

        <div className="max-w-3xl mx-auto space-y-6">
          {isPageLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div
                key={`sk-mural-${i}`}
                className="glass p-6 rounded-2xl relative overflow-hidden animate-pulse"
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
            <div className="glass p-8 rounded-2xl text-center text-red-500 font-bold">
              Erro ao carregar avisos do mural.
            </div>
          ) : notices.length === 0 ? (
            <div className="glass p-8 rounded-2xl text-center text-slate-500 font-bold">
              Nenhum aviso no mural no momento.
            </div>
          ) : (
            <div className="space-y-6">
              {notices.map((notice: NoticeDTO) => {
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
                  <div
                    key={notice.id}
                    onClick={() => navigate(`aviso/${notice.id}`)}
                    className="glass p-6 rounded-2xl relative overflow-hidden cursor-pointer hover:shadow-lg hover:scale-[1.01] transition-all group"
                  >
                    <div className={`absolute top-0 left-0 w-1 h-full ${typeConfig.borderClass}`} />

                    {/* Topo do Card */}
                    <div className="flex justify-between items-start gap-2 mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 shrink-0">
                          {icon}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-900 dark:text-white group-hover:text-primary transition-colors truncate">
                            {notice.remetente}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {new Date(notice.dataPostagem).toLocaleDateString('pt-BR')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                        {attachmentsCount > 0 && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 text-[11px] font-semibold"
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

                    {/* Título do Aviso */}
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2 leading-snug">
                      {notice.titulo}
                    </h2>

                    {/* Fallback suave para cartaz legado sem registros em anexos */}
                    {hasLegacyImage && notice.imagemUrl && (
                      <div className="my-3 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 p-2 flex items-center justify-center">
                        <img
                          src={notice.imagemUrl}
                          alt={notice.titulo}
                          className="max-h-64 sm:max-h-80 w-auto h-auto max-w-full object-contain rounded-xl shadow-xs group-hover:scale-[1.01] transition-transform duration-300"
                          loading="lazy"
                        />
                      </div>
                    )}

                    {/* Resumo da Mensagem */}
                    <p className="text-slate-600 dark:text-slate-300 line-clamp-2 text-sm leading-relaxed">
                      {notice.mensagem}
                    </p>

                    {/* Chips dos Links Anexos */}
                    {hasLinks && (
                      <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/60 flex-wrap">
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
                  </div>
                );
              })}
            </div>
          )}

          {/* Paginação Real mantida estável durante a troca de página (GEMINI.md Seção 5: 5 itens) */}
          {totalPages > 1 && !isLoading && !isError && (
            <div className="p-4 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/30 rounded-2xl border border-slate-200/50 dark:border-slate-800">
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

      <Outlet />
    </>
  );
}
