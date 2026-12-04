import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Paperclip,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  ACCEPTED_FORMATS_DESCRIPTION,
  ATTACHMENT_ACCEPT_ATTRIBUTE,
  MAX_ATTACHMENT_BYTES,
  formatFileSize,
  getAttachmentVisualMeta,
  isExtensionCompatibleWithMime,
  isImageAttachment,
  resolveAttachmentMimeType,
  type AttachmentItemSummary,
} from '@/utils/attachmentUtils';
import { ConfirmModal } from './ConfirmModal';

export interface FileDropzoneProps {
  /** Rótulo principal da seção de anexos. */
  label?: string;
  /** Lista de anexos já persistidos no servidor (modo edição). */
  existingAttachments: AttachmentItemSummary[];
  /** Lista de novos arquivos aguardando envio ao salvar o formulário. */
  pendingFiles: File[];
  /** Callback acionado quando novos arquivos válidos e (se imagem) comprimidos são adicionados. */
  onAddPendingFiles: (files: File[]) => void;
  /** Callback acionado ao remover um arquivo pendente pelo índice. */
  onRemovePendingFile: (index: number) => void;
  /** Callback assíncrono opcional para excluir permanentemente um anexo existente após confirmação. */
  onDeleteExistingAttachment?: (anexo: AttachmentItemSummary) => Promise<void> | void;
  /** Indica se a exclusão de um anexo existente está em andamento. */
  isDeletingExisting?: boolean;
  /** Desabilita interações durante o envio do formulário pai. */
  disabled?: boolean;
  /** Notifica o componente pai sobre mudanças no estado de compressão client-side. */
  onCompressingChange?: (compressing: boolean) => void;
}

/**
 * Componente reutilizável de upload de múltiplos anexos com suporte a clique e Drag-and-Drop.
 * Valida estritamente os 14 formatos oficiais via SSOT (`@shared/constants/attachments`),
 * controla a cota cumulativa de 5 MB (existentes + pendentes) e comprime imagens no cliente.
 */
export function FileDropzone({
  label = 'Anexos Físicos',
  existingAttachments,
  pendingFiles,
  onAddPendingFiles,
  onRemovePendingFile,
  onDeleteExistingAttachment,
  isDeletingExisting = false,
  disabled = false,
  onCompressingChange,
}: FileDropzoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounterRef = useRef(0);

  const [isDragging, setIsDragging] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [attachmentToDelete, setAttachmentToDelete] = useState<AttachmentItemSummary | null>(null);

  const existingBytes = existingAttachments.reduce((sum, a) => sum + (a.tamanhoBytes || 0), 0);
  const pendingBytes = pendingFiles.reduce((sum, f) => sum + f.size, 0);
  const totalBytes = existingBytes + pendingBytes;
  const quotaPercentage = Math.min(100, Math.round((totalBytes / MAX_ATTACHMENT_BYTES) * 100));
  const isQuotaFull = totalBytes >= MAX_ATTACHMENT_BYTES;
  const isBlocked = disabled || isCompressing || isQuotaFull;

  const setCompressingState = (value: boolean) => {
    setIsCompressing(value);
    onCompressingChange?.(value);
  };

  const processFileList = async (fileList: FileList | File[]) => {
    const incomingFiles = Array.from(fileList);
    if (incomingFiles.length === 0) return;

    setLocalError(null);
    setCompressingState(true);

    try {
      const validFiles: File[] = [];
      let currentTotalBytes = totalBytes;
      const rejectedReasons: string[] = [];

      for (const originalFile of incomingFiles) {
        const resolvedMime = resolveAttachmentMimeType(originalFile.name, originalFile.type);

        if (!isExtensionCompatibleWithMime(originalFile.name, resolvedMime)) {
          rejectedReasons.push(
            `"${originalFile.name}" possui formato ou extensão não permitidos.`
          );
          continue;
        }

        if (originalFile.size <= 0) {
          rejectedReasons.push(`"${originalFile.name}" está vazio.`);
          continue;
        }

        let fileToUpload =
          originalFile.type === resolvedMime
            ? originalFile
            : new File([originalFile], originalFile.name, {
                type: resolvedMime,
                lastModified: originalFile.lastModified,
              });

        // Compressão client-side apenas para imagens (JPEG, PNG, WEBP)
        if (isImageAttachment({ mimeType: resolvedMime, nomeArquivo: originalFile.name })) {
          try {
            const imageCompression = (await import('browser-image-compression')).default;
            const compressedBlob = await imageCompression(fileToUpload, {
              maxSizeMB: 1,
              maxWidthOrHeight: 1920,
              useWebWorker: true,
            });
            const finalMime = isExtensionCompatibleWithMime(originalFile.name, compressedBlob.type)
              ? compressedBlob.type
              : resolvedMime;
            fileToUpload = new File([compressedBlob], originalFile.name, {
              type: finalMime,
              lastModified: Date.now(),
            });
          } catch {
            // Mantém a imagem original caso a compressão falhe no navegador
          }
        }

        if (currentTotalBytes + fileToUpload.size > MAX_ATTACHMENT_BYTES) {
          rejectedReasons.push(
            `O limite cumulativo de ${formatFileSize(MAX_ATTACHMENT_BYTES)} foi atingido ao adicionar "${originalFile.name}".`
          );
          break;
        }

        currentTotalBytes += fileToUpload.size;
        validFiles.push(fileToUpload);
      }

      if (rejectedReasons.length > 0) {
        setLocalError(
          `${rejectedReasons[0]} Formatos aceitos: ${ACCEPTED_FORMATS_DESCRIPTION}.`
        );
      }

      if (validFiles.length > 0) {
        onAddPendingFiles(validFiles);
      }
    } catch {
      setLocalError('Não foi possível processar os arquivos selecionados.');
    } finally {
      setCompressingState(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      void processFileList(e.target.files);
    }
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (isBlocked) return;
    dragCounterRef.current += 1;
    if (dragCounterRef.current === 1) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (isBlocked) {
      e.dataTransfer.dropEffect = 'none';
      return;
    }
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);

    if (isBlocked) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processFileList(e.dataTransfer.files);
    }
  };

  const handleConfirmDelete = async () => {
    if (!attachmentToDelete || !onDeleteExistingAttachment) return;
    try {
      await onDeleteExistingAttachment(attachmentToDelete);
    } finally {
      setAttachmentToDelete(null);
    }
  };

  return (
    <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
      {/* Cabeçalho e indicador de cota */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
          <Paperclip className="w-4 h-4 text-primary shrink-0" />
          <span>{label}</span>
        </label>
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {formatFileSize(totalBytes)} / 5 MB ({quotaPercentage}%)
        </span>
      </div>

      {/* Barra de Progresso da Cota Cumulativa */}
      <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full transition-all duration-300 ${
            quotaPercentage >= 95
              ? 'bg-rose-500'
              : quotaPercentage >= 75
              ? 'bg-amber-500'
              : 'bg-primary'
          }`}
          style={{ width: `${quotaPercentage}%` }}
        />
      </div>

      {/* Zona de Arraste e Clique */}
      <div
        role="button"
        tabIndex={isBlocked ? -1 : 0}
        aria-disabled={isBlocked}
        onClick={() => {
          if (!isBlocked) fileInputRef.current?.click();
        }}
        onKeyDown={(e) => {
          if (!isBlocked && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-2xl p-4 sm:p-5 flex flex-col items-center justify-center text-center transition-all select-none ${
          isBlocked
            ? 'border-slate-200 dark:border-slate-800 opacity-55 cursor-not-allowed bg-slate-50/40 dark:bg-slate-900/30'
            : isDragging
            ? 'border-primary bg-primary/5 ring-2 ring-primary/20 scale-[1.01] cursor-copy'
            : 'border-slate-200 dark:border-slate-700 hover:border-primary/50 dark:hover:border-primary/50 bg-slate-50/50 dark:bg-slate-800/20 cursor-pointer'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ATTACHMENT_ACCEPT_ATTRIBUTE}
          onChange={handleInputChange}
          disabled={isBlocked}
          className="hidden"
        />

        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center mb-2 transition-colors ${
            isDragging
              ? 'bg-primary text-white shadow-md shadow-primary/20'
              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-primary shadow-sm'
          }`}
        >
          {isCompressing ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <UploadCloud className="w-5 h-5" />
          )}
        </div>

        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
          {isCompressing
            ? 'Otimizando imagens selecionadas...'
            : isQuotaFull
            ? 'Cota máxima de 5 MB atingida'
            : isDragging
            ? 'Solte os arquivos aqui para anexar'
            : 'Arraste e solte arquivos aqui ou clique para selecionar'}
        </span>
        <span className="text-[11px] text-slate-400 mt-1 max-w-lg leading-relaxed">
          {ACCEPTED_FORMATS_DESCRIPTION}. Imagens são otimizadas automaticamente (cota total de 5 MB).
        </span>
      </div>

      {/* Erro inline de validação/cota */}
      {localError && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 text-xs font-medium flex items-start gap-2 animate-in fade-in duration-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{localError}</span>
        </div>
      )}

      {/* Anexos já salvos no servidor */}
      {existingAttachments.length > 0 && (
        <div className="space-y-2 pt-1">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
            Anexos já salvos ({existingAttachments.length}):
          </span>
          <div className="space-y-1.5">
            {existingAttachments.map((anexo) => {
              const { Icon, containerClass, label: typeLabel } = getAttachmentVisualMeta(anexo);
              return (
                <div
                  key={anexo.id}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 text-xs shadow-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${containerClass}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p
                        className="font-bold text-slate-800 dark:text-slate-200 truncate"
                        title={anexo.nomeArquivo}
                      >
                        {anexo.nomeArquivo}
                      </p>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {typeLabel} · {formatFileSize(anexo.tamanhoBytes)}
                      </span>
                    </div>
                  </div>

                  {onDeleteExistingAttachment && (
                    <button
                      type="button"
                      onClick={() => setAttachmentToDelete(anexo)}
                      disabled={disabled || isDeletingExisting}
                      className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors disabled:opacity-50 shrink-0 ml-2 cursor-pointer"
                      title="Excluir este anexo permanentemente"
                      aria-label={`Excluir anexo ${anexo.nomeArquivo}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Novos anexos pendentes de upload */}
      {pendingFiles.length > 0 && (
        <div className="space-y-2 pt-1">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
            Novos anexos a enviar ({pendingFiles.length}):
          </span>
          <div className="space-y-1.5">
            {pendingFiles.map((file, idx) => {
              const { Icon, containerClass, label: typeLabel } = getAttachmentVisualMeta({
                mimeType: file.type,
                nomeArquivo: file.name,
              });
              return (
                <div
                  key={`pending-file-${file.name}-${idx}`}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 text-xs shadow-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${containerClass}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p
                        className="font-bold text-slate-800 dark:text-slate-200 truncate"
                        title={file.name}
                      >
                        {file.name}
                      </p>
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                        {typeLabel} · {formatFileSize(file.size)} (novo)
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemovePendingFile(idx)}
                    disabled={disabled || isCompressing}
                    className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors disabled:opacity-50 shrink-0 ml-2 cursor-pointer"
                    title="Remover arquivo da fila"
                    aria-label={`Remover arquivo ${file.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal de confirmação para exclusão permanente de anexo salvo */}
      <ConfirmModal
        isOpen={!!attachmentToDelete}
        title="Excluir Anexo"
        message={`Tem certeza que deseja excluir o anexo "${attachmentToDelete?.nomeArquivo}"? Esta ação removerá o arquivo do armazenamento imediatamente e não pode ser desfeita.`}
        isDestructive={true}
        isLoading={isDeletingExisting}
        confirmText="Excluir Anexo"
        onConfirm={handleConfirmDelete}
        onCancel={() => setAttachmentToDelete(null)}
      />
    </div>
  );
}
