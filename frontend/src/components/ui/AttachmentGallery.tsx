import { useState } from 'react';
import {
  AlertCircle,
  Download,
  Image as ImageIcon,
  Loader2,
  Maximize2,
} from 'lucide-react';
import type { AttachmentDownloadResponseDTO } from '@shared/types';
import {
  formatFileSize,
  getAttachmentVisualMeta,
  isImageAttachment,
  type AttachmentItemSummary,
} from '@/utils/attachmentUtils';
import { downloadFileSafely } from '@/features/class-admin/utils/downloadHelper';
import { AttachmentImagePreview } from '@/features/class-admin/components/AttachmentImagePreview';
import { ImageLightboxModal } from './ImageLightboxModal';

export interface AttachmentGalleryProps {
  /** Prefixo de namespace para cache de URLs assinadas (ex: `'event'` ou `'notice'`). */
  cacheScope: string;
  /** ID do recurso pai (evento ou aviso). */
  ownerId: string;
  /** Lista de anexos físicos retornados pela API. */
  attachments: AttachmentItemSummary[];
  /** Busca as URLs assinadas (`downloadUrl` e `forceDownloadUrl`) para um anexo específico. */
  getDownloadInfo: (
    anexoId: string,
    disposition?: 'inline' | 'attachment'
  ) => Promise<AttachmentDownloadResponseDTO>;
  /** Indica se a busca de URLs assinadas está habilitada (ex: token disponível). */
  enabled?: boolean;
  /** Exibe o aviso legal de auto-expurgo após 7 dias (true para Atividades da Turma; false para Mural Geral). */
  showSevenDayPurgeNotice?: boolean;
  /** Quando não há anexos e o evento encerrou há mais de 7 dias, exibe o banner informativo de expurgo. */
  isExpiredPastSevenDays?: boolean;
  /** Mensagem exibida quando não há nenhum anexo (se omitido, oculta estado vazio). */
  emptyMessage?: string | null;
  /** Layout de grade (1 coluna em modais estreitos, 2 colunas em áreas expandidas desktop). */
  columns?: 1 | 2;
  /** URL legada de imagem de destaque (`notice.imagemUrl`), usada como fallback suave apenas quando `attachments` estiver vazio. */
  legacyImageUrl?: string | null;
  /** Título de acessibilidade para a imagem legada. */
  legacyImageTitle?: string;
}

/**
 * Galeria unificada de visualização e download de anexos físicos (14 formatos oficiais).
 * Reutilizada em `EventModal.tsx`, `EventList.tsx` e `NoticeModal.tsx`.
 */
export function AttachmentGallery({
  cacheScope,
  ownerId,
  attachments,
  getDownloadInfo,
  enabled = true,
  showSevenDayPurgeNotice = false,
  isExpiredPastSevenDays = false,
  emptyMessage = null,
  columns = 1,
  legacyImageUrl = null,
  legacyImageTitle = 'Imagem anexa',
}: AttachmentGalleryProps) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [isLegacyLightboxOpen, setIsLegacyLightboxOpen] = useState(false);
  const [isDownloadingLegacy, setIsDownloadingLegacy] = useState(false);

  const handleDownloadFile = async (anexo: AttachmentItemSummary) => {
    setDownloadError(null);
    setDownloadingId(anexo.id);
    try {
      const info = await getDownloadInfo(anexo.id, 'attachment');
      await downloadFileSafely({
        url: info.downloadUrl,
        forceDownloadUrl: info.forceDownloadUrl,
        filename: info.nomeArquivo || anexo.nomeArquivo,
        mimeType: info.mimeType || anexo.mimeType,
      });
    } catch {
      setDownloadError(
        `Não foi possível baixar "${anexo.nomeArquivo}". Tente novamente em instantes.`
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadLegacyImage = async () => {
    if (!legacyImageUrl) return;
    setDownloadError(null);
    setIsDownloadingLegacy(true);
    try {
      await downloadFileSafely({
        url: legacyImageUrl,
        filename: `${legacyImageTitle.slice(0, 60).trim() || 'imagem'}.png`,
      });
    } catch {
      setDownloadError('Não foi possível baixar a imagem. Tente novamente.');
    } finally {
      setIsDownloadingLegacy(false);
    }
  };

  const hasAttachments = attachments.length > 0;
  const gridClass = columns === 2 ? 'grid grid-cols-1 md:grid-cols-2 gap-3 w-full' : 'space-y-3 w-full';

  // Fallback suave para avisos legados que possuíam apenas `imagemUrl` antes da tabela `avisos_gerais_anexos`
  if (!hasAttachments && legacyImageUrl) {
    return (
      <div className="space-y-3 w-full">
        {downloadError && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 text-xs font-medium flex items-start gap-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{downloadError}</span>
          </div>
        )}

        <div className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm overflow-hidden w-full">
          <div className="flex items-center justify-between p-3 border-b border-slate-100 dark:border-slate-700/60 bg-slate-50/70 dark:bg-slate-800/70 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/30 dark:text-blue-400 flex items-center justify-center shrink-0">
                <ImageIcon className="w-4 h-4" />
              </div>
              <p className="font-bold text-slate-900 dark:text-white truncate">{legacyImageTitle}</p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 ml-2">
              <button
                type="button"
                onClick={() => void handleDownloadLegacyImage()}
                disabled={isDownloadingLegacy}
                className="px-2.5 py-1 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                title="Baixar imagem"
              >
                {isDownloadingLegacy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">Baixar</span>
              </button>
              <button
                type="button"
                onClick={() => setIsLegacyLightboxOpen(true)}
                className="px-2.5 py-1 text-[11px] font-bold bg-primary/10 hover:bg-primary/20 text-primary rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Visualizar em tela cheia"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Tela Cheia</span>
              </button>
            </div>
          </div>

          <div className="p-3 bg-slate-50/40 dark:bg-slate-900/40 flex items-center justify-center">
            <div
              onClick={() => setIsLegacyLightboxOpen(true)}
              className="relative group w-full flex items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-900/5 dark:bg-black/20 p-2 cursor-pointer"
              title="Clique para ampliar em tela cheia"
            >
              <img
                src={legacyImageUrl}
                alt={legacyImageTitle}
                className="max-h-64 max-w-full w-auto object-contain rounded-lg transition-transform duration-200 group-hover:scale-[1.01]"
                loading="lazy"
              />
            </div>
          </div>
        </div>

        <ImageLightboxModal
          isOpen={isLegacyLightboxOpen}
          onClose={() => setIsLegacyLightboxOpen(false)}
          imageUrl={legacyImageUrl}
          fileName={`${legacyImageTitle.slice(0, 60).trim() || 'imagem'}.png`}
        />
      </div>
    );
  }

  if (!hasAttachments) {
    if (showSevenDayPurgeNotice && isExpiredPastSevenDays) {
      return (
        <div className="w-full p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 text-amber-900 dark:text-amber-300 text-xs leading-relaxed flex items-start gap-2.5 whitespace-normal break-words">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <span className="flex-1">
            Os anexos desta atividade foram removidos para otimização do armazenamento (o prazo
            encerrou há mais de 7 dias).
          </span>
        </div>
      );
    }

    if (emptyMessage) {
      return (
        <p className="text-xs text-slate-400 italic bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
          {emptyMessage}
        </p>
      );
    }

    return null;
  }

  return (
    <div className="space-y-3 w-full">
      {downloadError && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 text-xs font-medium flex items-start gap-2 animate-in fade-in">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{downloadError}</span>
        </div>
      )}

      <div className={gridClass}>
        {attachments.map((anexo) => {
          if (isImageAttachment(anexo)) {
            return (
              <AttachmentImagePreview
                key={anexo.id}
                queryKey={['attachment-signed-url', cacheScope, ownerId, anexo.id]}
                fetchDownloadInfo={() => getDownloadInfo(anexo.id, 'inline')}
                anexo={anexo}
                enabled={enabled}
              />
            );
          }

          const { Icon, containerClass, label } = getAttachmentVisualMeta(anexo);
          const isDownloading = downloadingId === anexo.id;

          return (
            <div
              key={anexo.id}
              className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm hover:border-slate-300 dark:hover:border-slate-600 transition-colors gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${containerClass}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span
                    className="text-sm font-bold text-slate-900 dark:text-white truncate"
                    title={anexo.nomeArquivo}
                  >
                    {anexo.nomeArquivo}
                  </span>
                  <span className="text-xs text-slate-400">
                    {label} · {formatFileSize(anexo.tamanhoBytes)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleDownloadFile(anexo);
                }}
                disabled={isDownloading}
                className="px-3 py-1.5 text-xs font-bold bg-primary/10 hover:bg-primary/20 text-primary rounded-xl flex items-center gap-1.5 transition-colors disabled:opacity-50 shrink-0 cursor-pointer active:scale-95"
                title={`Baixar ${anexo.nomeArquivo}`}
              >
                {isDownloading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{isDownloading ? 'Baixando...' : 'Baixar'}</span>
              </button>
            </div>
          );
        })}
      </div>

      {showSevenDayPurgeNotice && (
        <div className="w-full p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 text-slate-600 dark:text-slate-300 text-xs leading-relaxed flex items-start gap-2.5 whitespace-normal break-words">
          <AlertCircle className="w-4 h-4 shrink-0 text-slate-500 mt-0.5" />
          <span className="flex-1">
            <strong className="font-semibold text-slate-800 dark:text-slate-100">Nota:</strong> Para
            otimização de armazenamento do sistema, os arquivos anexados ficam disponíveis até 7
            dias após o prazo final da atividade. Após esse período, os anexos físicos são
            automaticamente removidos.
          </span>
        </div>
      )}
    </div>
  );
}
