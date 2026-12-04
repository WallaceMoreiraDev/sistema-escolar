import type { LucideIcon } from 'lucide-react';
import {
  FileArchive,
  FileCode,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Presentation,
} from 'lucide-react';
import {
  ALLOWED_ATTACHMENT_EXTENSIONS_BY_MIME,
  ATTACHMENT_ACCEPT_ATTRIBUTE,
  MAX_ATTACHMENT_BYTES,
  getFileExtension,
  isAllowedAttachmentMimeType,
  isExtensionCompatibleWithMime,
  isInlineSafeAttachmentMimeType,
  type AllowedAttachmentMimeType,
} from '@shared/constants/attachments';

export {
  ATTACHMENT_ACCEPT_ATTRIBUTE,
  MAX_ATTACHMENT_BYTES,
  getFileExtension,
  isAllowedAttachmentMimeType,
  isExtensionCompatibleWithMime,
  isInlineSafeAttachmentMimeType,
};

/** Metadados mínimos de um anexo físico para detecção visual e de formato. */
export interface AttachmentItemSummary {
  id: string;
  nomeArquivo: string;
  tamanhoBytes: number;
  mimeType: string;
}

export type AttachmentCategory =
  | 'image'
  | 'pdf'
  | 'word'
  | 'powerpoint'
  | 'spreadsheet'
  | 'text'
  | 'archive'
  | 'other';

export interface AttachmentVisualMeta {
  category: AttachmentCategory;
  Icon: LucideIcon;
  containerClass: string;
  label: string;
}

const IMAGE_MIME_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
const WORD_MIME_TYPES: readonly string[] = [
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
];
const POWERPOINT_MIME_TYPES: readonly string[] = [
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint',
];
const SPREADSHEET_MIME_TYPES: readonly string[] = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
];
const ARCHIVE_MIME_TYPES: readonly string[] = [
  'application/zip',
  'application/x-zip-compressed',
];

/**
 * Formata um tamanho em bytes para representação legível (B, KB, MB, GB).
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

/**
 * Resolve um MIME type permitido a partir da extensão quando o navegador não informa `file.type`
 * (comum no Windows ao arrastar arquivos `.csv`, `.txt` ou pacotes Office).
 * Se o navegador já informar um `file.type` não vazio, mantém exatamente o informado para
 * preservar a detecção de spoofing via `isExtensionCompatibleWithMime`.
 */
export function resolveAttachmentMimeType(fileName: string, declaredMime: string): string {
  const trimmedMime = declaredMime.trim();
  if (trimmedMime) {
    return trimmedMime;
  }

  const ext = getFileExtension(fileName);
  if (!ext) {
    return '';
  }

  const entries = Object.entries(ALLOWED_ATTACHMENT_EXTENSIONS_BY_MIME) as Array<
    [AllowedAttachmentMimeType, readonly string[]]
  >;
  const match = entries.find(([, extensions]) => extensions.includes(ext));
  return match ? match[0] : '';
}

/**
 * Verifica se o arquivo é uma imagem suportada pela allowlist oficial (JPEG, PNG ou WEBP).
 */
export function isImageAttachment(file: { mimeType?: string; nomeArquivo?: string }): boolean {
  if (file.mimeType && IMAGE_MIME_TYPES.includes(file.mimeType)) {
    return true;
  }
  const ext = getFileExtension(file.nomeArquivo || '');
  return ext === '.jpg' || ext === '.jpeg' || ext === '.png' || ext === '.webp';
}

/**
 * Verifica se o arquivo é uma planilha (Excel `.xlsx`/`.xls` ou `.csv`).
 */
export function isSpreadsheetAttachment(file: { mimeType?: string; nomeArquivo?: string }): boolean {
  if (file.mimeType && SPREADSHEET_MIME_TYPES.includes(file.mimeType)) {
    return true;
  }
  const ext = getFileExtension(file.nomeArquivo || '');
  return ext === '.xlsx' || ext === '.xls' || ext === '.csv';
}

/**
 * Classifica o anexo em uma das categorias oficiais correspondentes aos 14 formatos suportados.
 */
export function getAttachmentCategory(file: {
  mimeType?: string;
  nomeArquivo?: string;
}): AttachmentCategory {
  const mime = file.mimeType || '';
  const ext = getFileExtension(file.nomeArquivo || '');

  if (IMAGE_MIME_TYPES.includes(mime) || ['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
    return 'image';
  }
  if (mime === 'application/pdf' || ext === '.pdf') {
    return 'pdf';
  }
  if (WORD_MIME_TYPES.includes(mime) || ext === '.docx' || ext === '.doc') {
    return 'word';
  }
  if (POWERPOINT_MIME_TYPES.includes(mime) || ext === '.pptx' || ext === '.ppt') {
    return 'powerpoint';
  }
  if (SPREADSHEET_MIME_TYPES.includes(mime) || ['.xlsx', '.xls', '.csv'].includes(ext)) {
    return 'spreadsheet';
  }
  if (mime === 'text/plain' || ext === '.txt') {
    return 'text';
  }
  if (ARCHIVE_MIME_TYPES.includes(mime) || ext === '.zip') {
    return 'archive';
  }

  return 'other';
}

/**
 * Retorna ícone Lucide React, paleta semântica e rótulo de formato para qualquer um dos 14 tipos suportados.
 */
export function getAttachmentVisualMeta(file: {
  mimeType?: string;
  nomeArquivo?: string;
}): AttachmentVisualMeta {
  const category = getAttachmentCategory(file);

  switch (category) {
    case 'image':
      return {
        category,
        Icon: ImageIcon,
        containerClass: 'bg-blue-50 text-blue-600 dark:bg-blue-950/30 dark:text-blue-400',
        label: 'Imagem',
      };
    case 'pdf':
      return {
        category,
        Icon: FileText,
        containerClass: 'bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400',
        label: 'PDF',
      };
    case 'word':
      return {
        category,
        Icon: FileText,
        containerClass: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/30 dark:text-indigo-400',
        label: 'Word',
      };
    case 'powerpoint':
      return {
        category,
        Icon: Presentation,
        containerClass: 'bg-orange-50 text-orange-600 dark:bg-orange-950/30 dark:text-orange-400',
        label: 'Apresentação',
      };
    case 'spreadsheet':
      return {
        category,
        Icon: FileSpreadsheet,
        containerClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400',
        label: 'Planilha',
      };
    case 'text':
      return {
        category,
        Icon: FileCode,
        containerClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
        label: 'Texto',
      };
    case 'archive':
      return {
        category,
        Icon: FileArchive,
        containerClass: 'bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400',
        label: 'Compactado',
      };
    default:
      return {
        category: 'other',
        Icon: FileText,
        containerClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
        label: 'Arquivo',
      };
  }
}

/**
 * Descrição amigável dos 14 formatos aceitos pela plataforma.
 */
export const ACCEPTED_FORMATS_DESCRIPTION =
  'Imagens (JPG, PNG, WEBP), PDF, Word (DOC/DOCX), PowerPoint (PPT/PPTX), Excel/CSV (XLS/XLSX/CSV), TXT e ZIP';
