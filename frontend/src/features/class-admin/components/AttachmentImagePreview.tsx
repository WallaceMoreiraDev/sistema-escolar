import { useEffect, useState } from 'react';
import { useQuery, type QueryKey } from '@tanstack/react-query';
import {
  AlertCircle,
  Download,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Trash2,
} from 'lucide-react';
import type { AttachmentDownloadResponseDTO } from '@shared/types';
import { formatFileSize, type AttachmentItemSummary } from '@/utils/attachmentUtils';
import { downloadFileSafely } from '@/features/class-admin/utils/downloadHelper';
import { ImageLightboxModal } from '@/components/ui/ImageLightboxModal';
import {
  cacheAttachmentImageFromUrl,
  getCachedAttachmentImageBlob,
} from '@/utils/offlineImageCache';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

export interface AttachmentImagePreviewProps {
  /** Chave única do TanStack Query para cache da URL assinada (50 min). */
  queryKey: QueryKey;
  /** Função que solicita ao backend as URLs assinadas (`downloadUrl` e `forceDownloadUrl`). */
  fetchDownloadInfo: () => Promise<AttachmentDownloadResponseDTO>;
  /** Metadados do anexo de imagem. */
  anexo: AttachmentItemSummary;
  /** Controla se a query deve executar (ex: usuário autenticado). */
  enabled?: boolean;
  /** Exibe ação de exclusão no cabeçalho do preview quando permitido. */
  canDelete?: boolean;
  /** Callback de exclusão quando `canDelete` for `true`. */
  onDelete?: () => void;
}

/**
 * Componente agnóstico de pré-visualização inline de imagens privadas (Atividades da Turma e Mural Geral).
 * Integra-se ao `ImageLightboxModal` com download multiplataforma real via `forceDownloadUrl`
 * e suporta visualização offline para imagens já abertas anteriormente.
 */
export function AttachmentImagePreview({
  queryKey,
  fetchDownloadInfo,
  anexo,
  enabled = true,
  canDelete = false,
  onDelete,
}: AttachmentImagePreviewProps) {
  const isOnline = useOnlineStatus();
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [offlineBlobUrl, setOfflineBlobUrl] = useState<string | null>(null);
  const [offlineResolvedId, setOfflineResolvedId] = useState<string | null>(null);

  const {
    data: downloadInfo,
    isLoading,
    isError,
  } = useQuery({
    queryKey,
    queryFn: fetchDownloadInfo,
    enabled: enabled && isOnline,
    staleTime: 1000 * 60 * 50, // 50 minutos de cache para URL assinada (expira em 60 min)
  });

  const remotePreviewUrl = downloadInfo?.downloadUrl || null;
  const forceDownloadUrl = downloadInfo?.forceDownloadUrl || null;
  const resolvedMimeType = downloadInfo?.mimeType || anexo.mimeType;

  // Ao carregar online, salva uma cópia em background no Cache API isolado (chaveado por anexo.id)
  useEffect(() => {
    if (!isOnline || !remotePreviewUrl) return;
    void cacheAttachmentImageFromUrl(anexo.id, remotePreviewUrl);
  }, [isOnline, remotePreviewUrl, anexo.id]);

  const needsOfflineLookup = (!remotePreviewUrl || !isOnline) && (!isOnline || isError);

  // Quando offline ou se a busca de signed URL falhar, tenta recuperar a cópia salva em cache
  useEffect(() => {
    if (!needsOfflineLookup) {
      return;
    }

    let isCancelled = false;
    let createdObjectUrl: string | null = null;

    void getCachedAttachmentImageBlob(anexo.id)
      .then((blob) => {
        if (isCancelled) return;
        if (blob) {
          createdObjectUrl = URL.createObjectURL(blob);
          setOfflineBlobUrl(createdObjectUrl);
        } else {
          setOfflineBlobUrl(null);
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setOfflineResolvedId(anexo.id);
        }
      });

    return () => {
      isCancelled = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [anexo.id, needsOfflineLookup]);

  const isCheckingOffline = needsOfflineLookup && offlineResolvedId !== anexo.id;
  const previewUrl = remotePreviewUrl || offlineBlobUrl;
  const showSkeleton = (isLoading && isOnline) || (!previewUrl && isCheckingOffline);

  const handleDirectDownload = async () => {
    if (!previewUrl && !forceDownloadUrl) return;
    setDownloadError(null);
    setIsDownloading(true);
    try {
      await downloadFileSafely({
        url: previewUrl,
        forceDownloadUrl,
        filename: downloadInfo?.nomeArquivo || anexo.nomeArquivo,
        mimeType: resolvedMimeType,
      });
    } catch {
      setDownloadError('Não foi possível baixar a imagem. Tente novamente.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <>
      <div className="flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm overflow-hidden transition-colors w-full">
        {/* Barra superior de informações e ações */}
        <div className="flex items-center justify-between p-3 border-b border-slate-100 dark:border-slate-700/60 bg-slate-50/70 dark:bg-slate-800/70 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/30 dark:text-blue-400 flex items-center justify-center shrink-0">
              <ImageIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p
                className="font-bold text-slate-900 dark:text-white truncate"
                title={anexo.nomeArquivo}
              >
                {anexo.nomeArquivo}
              </p>
              <span className="text-slate-400 text-[11px] block">
                {formatFileSize(anexo.tamanhoBytes)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-2">
            {previewUrl && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleDirectDownload();
                  }}
                  disabled={isDownloading}
                  className="px-2.5 py-1 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  title="Baixar imagem"
                >
                  {isDownloading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">Baixar</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsLightboxOpen(true);
                  }}
                  className="px-2.5 py-1 text-[11px] font-bold bg-primary/10 hover:bg-primary/20 text-primary rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Visualizar imagem em tela cheia"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Tela Cheia</span>
                </button>
              </>
            )}

            {canDelete && onDelete && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="p-1.5 text-slate-400 hover:text-rose-500 transition-colors rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                title="Excluir imagem"
                aria-label={`Excluir imagem ${anexo.nomeArquivo}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {downloadError && (
          <div className="px-3 py-2 bg-red-50 dark:bg-red-950/30 border-b border-red-200/80 dark:border-red-900/50 text-red-600 dark:text-red-400 text-[11px] font-semibold flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{downloadError}</span>
          </div>
        )}

        {/* Área de Preview da Imagem */}
        <div className="p-3 bg-slate-50/40 dark:bg-slate-900/40 flex items-center justify-center min-h-[160px] w-full">
          {showSkeleton ? (
            /* Skeleton Loader refinado */
            <div className="h-44 w-full rounded-xl bg-slate-200/70 dark:bg-slate-800/80 animate-pulse flex items-center justify-center">
              <div className="w-10 h-10 rounded-xl bg-slate-300/70 dark:bg-slate-700/80" />
            </div>
          ) : !previewUrl ? (
            <div className="p-4 text-center text-amber-600 dark:text-amber-400 text-xs flex flex-col items-center gap-1.5">
              <AlertCircle className="w-5 h-5" />
              <span>
                {!isOnline
                  ? 'Imagem indisponível offline (abra online ao menos uma vez para salvar em cache).'
                  : 'Não foi possível exibir a prévia da imagem.'}
              </span>
              {forceDownloadUrl && isOnline && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleDirectDownload();
                  }}
                  disabled={isDownloading}
                  className="mt-1 text-primary font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  {isDownloading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>Baixar arquivo</span>
                </button>
              )}
            </div>
          ) : (
            <div
              className="relative group w-full flex items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-900/5 dark:bg-black/20 p-2 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                setIsLightboxOpen(true);
              }}
              title="Clique para ampliar em tela cheia"
            >
              <img
                src={previewUrl}
                alt={anexo.nomeArquivo}
                className="max-h-64 max-w-full w-auto object-contain rounded-lg transition-transform duration-200 group-hover:scale-[1.01]"
                loading="lazy"
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsLightboxOpen(true);
                }}
                className="absolute bottom-3 right-3 px-3 py-1.5 bg-slate-900/80 hover:bg-slate-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm shadow-md cursor-pointer"
                title="Abrir em tela cheia"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Tela Cheia</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Lightbox Modal de Tela Cheia com Download Real Multiplataforma */}
      <ImageLightboxModal
        isOpen={isLightboxOpen}
        onClose={() => setIsLightboxOpen(false)}
        imageUrl={previewUrl}
        forceDownloadUrl={forceDownloadUrl}
        fileName={downloadInfo?.nomeArquivo || anexo.nomeArquivo}
        mimeType={resolvedMimeType}
      />
    </>
  );
}
