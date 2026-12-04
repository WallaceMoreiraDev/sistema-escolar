import {
  AllowedAttachmentMimeType,
  MAX_ATTACHMENT_BYTES,
  getFileExtension,
  isAllowedAttachmentMimeType,
  isExtensionCompatibleWithMime,
} from '@shared/constants/attachments';
import { AppError } from './AppError';

/** Margem adicional para headers e boundaries de requisições multipart/form-data (64 KiB). */
const MULTIPART_OVERHEAD_MARGIN_BYTES = 65536;

/** Comprimento máximo para o nome de arquivo sanitizado gravado no storage_path. */
const MAX_STORAGE_FILENAME_LENGTH = 120;

/** Comprimento máximo para o nome de exibição gravado na coluna nome_arquivo (VARCHAR(255)). */
const MAX_DISPLAY_FILENAME_LENGTH = 255;

/** Quantidade inicial de bytes inspecionados em arquivos de texto/CSV para bloquear binários. */
const TEXT_NULL_BYTE_SCAN_LIMIT = 4096;

export interface AttachmentFilePayload {
  name: string;
  size: number;
  type: string;
  data: ArrayBuffer;
}

export interface ValidatedAttachmentResult {
  mimeType: AllowedAttachmentMimeType;
  displayName: string;
  storageFileName: string;
  sizeBytes: number;
}

/**
 * Compara o prefixo de um array de bytes com uma assinatura esperada.
 */
function hasBytePrefix(bytes: Uint8Array, signature: readonly number[], offset: number = 0): boolean {
  if (bytes.length < offset + signature.length) {
    return false;
  }
  for (let i = 0; i < signature.length; i++) {
    if (bytes[offset + i] !== signature[i]) {
      return false;
    }
  }
  return true;
}

/**
 * Verifica se o cabeçalho HTTP `Content-Length` excede o teto de 5 MB + margem multipart
 * antes de carregar o corpo inteiro na memória RAM do Worker (prevenção contra OOM).
 *
 * @param contentLengthHeader Valor bruto do header `content-length`.
 * @throws {AppError} `VALIDATION_ERROR` (400) caso o payload ultrapasse o teto permitido.
 */
export function assertSafeMultipartContentLength(contentLengthHeader?: string): void {
  if (!contentLengthHeader) return;
  const contentLength = Number(contentLengthHeader);
  if (Number.isFinite(contentLength) && contentLength > MAX_ATTACHMENT_BYTES + MULTIPART_OVERHEAD_MARGIN_BYTES) {
    throw new AppError('VALIDATION_ERROR', 400, 'O payload excede o limite máximo permitido de 5 MB.');
  }
}

/**
 * Sanitiza o nome de arquivo para composição segura do `storage_path` no Supabase Storage.
 * Remove caracteres de controle, sequências de path traversal (`..`, `/`, `\`),
 * normaliza caracteres especiais e limita o tamanho total preservando a extensão válida.
 *
 * @param rawName Nome original enviado pelo cliente.
 * @returns Nome seguro em ASCII pronto para uso em `storage_path`.
 */
export function sanitizeStorageFileName(rawName: string): string {
  const withoutControlAndPath = rawName
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[/\\]+/g, '_')
    .replace(/\.\.+/g, '.')
    .trim();

  const ext = getFileExtension(withoutControlAndPath);
  const rawBase = ext
    ? withoutControlAndPath.slice(0, withoutControlAndPath.length - ext.length)
    : withoutControlAndPath;

  const safeExt = ext.replace(/[^a-z0-9.]/g, '');
  let safeBase = rawBase
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '');

  if (!safeBase) {
    safeBase = 'anexo';
  }

  const maxBaseLength = Math.max(1, MAX_STORAGE_FILENAME_LENGTH - safeExt.length);
  if (safeBase.length > maxBaseLength) {
    safeBase = safeBase.slice(0, maxBaseLength).replace(/[._-]+$/g, '') || 'anexo';
  }

  return `${safeBase}${safeExt}`;
}

/**
 * Sanitiza o nome original do arquivo para persistência na coluna `nome_arquivo` (exibição ao usuário).
 * Remove caracteres de controle e separadores de diretório, preservando a extensão e o limite do banco.
 *
 * @param rawName Nome original enviado pelo cliente.
 * @returns Nome limpo e seguro para exibição e cabeçalho `Content-Disposition`.
 */
export function sanitizeDisplayFileName(rawName: string): string {
  const cleaned = rawName
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[/\\]+/g, '_')
    .replace(/\.\.+/g, '.')
    .replace(/["<>|:*?]/g, '')
    .trim();

  if (!cleaned) {
    return 'anexo';
  }

  if (cleaned.length <= MAX_DISPLAY_FILENAME_LENGTH) {
    return cleaned;
  }

  const ext = getFileExtension(cleaned);
  const maxBaseLength = Math.max(1, MAX_DISPLAY_FILENAME_LENGTH - ext.length);
  const base = ext ? cleaned.slice(0, cleaned.length - ext.length) : cleaned;
  return `${base.slice(0, maxBaseLength).trim() || 'anexo'}${ext}`;
}

/**
 * Valida a assinatura binária (Magic Bytes) do conteúdo do arquivo contra o MIME type declarado,
 * impedindo upload de executáveis, scripts ou arquivos falsificados (spoofing de extensão/MIME).
 *
 * @param data Buffer binário completo do arquivo enviado.
 * @param mimeType MIME type previamente aprovado na allowlist oficial.
 * @returns `true` quando os bytes iniciais correspondem ao formato declarado; `false` caso contrário.
 */
export function validateMagicBytes(data: ArrayBuffer, mimeType: AllowedAttachmentMimeType): boolean {
  const bytes = new Uint8Array(data);
  if (bytes.length === 0) {
    return false;
  }

  switch (mimeType) {
    case 'application/pdf':
      // %PDF-
      return hasBytePrefix(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]);

    case 'image/jpeg':
      // FF D8 FF
      return hasBytePrefix(bytes, [0xff, 0xd8, 0xff]);

    case 'image/png':
      // 89 50 4E 47 0D 0A 1A 0A
      return hasBytePrefix(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    case 'image/webp':
      // Bytes 0..3 = RIFF (52 49 46 46) e bytes 8..11 = WEBP (57 45 42 50)
      return (
        bytes.length >= 12 &&
        hasBytePrefix(bytes, [0x52, 0x49, 0x46, 0x46], 0) &&
        hasBytePrefix(bytes, [0x57, 0x45, 0x42, 0x50], 8)
      );

    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    case 'application/vnd.openxmlformats-officedocument.presentationml.presentation':
    case 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
    case 'application/zip':
    case 'application/x-zip-compressed':
      // Assinatura ZIP PK: local header (03 04), empty archive (05 06) ou spanned archive (07 08)
      return (
        hasBytePrefix(bytes, [0x50, 0x4b, 0x03, 0x04]) ||
        hasBytePrefix(bytes, [0x50, 0x4b, 0x05, 0x06]) ||
        hasBytePrefix(bytes, [0x50, 0x4b, 0x07, 0x08])
      );

    case 'application/msword':
    case 'application/vnd.ms-powerpoint':
    case 'application/vnd.ms-excel':
      // Assinatura OLE2 Compound Binary File (D0 CF 11 E0 A1 B1 1A E1)
      return hasBytePrefix(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);

    case 'text/plain':
    case 'text/csv': {
      // Rejeita presença de byte nulo (0x00) nos primeiros 4096 bytes para bloquear binários disfarçados
      const scanLength = Math.min(bytes.length, TEXT_NULL_BYTE_SCAN_LIMIT);
      for (let i = 0; i < scanLength; i++) {
        if (bytes[i] === 0x00) {
          return false;
        }
      }
      return true;
    }

    default:
      return false;
  }
}

/**
 * Executa o pipeline completo de segurança para upload de anexos:
 * 1. Valida tamanho real do arquivo (> 0 e <= 5 MB).
 * 2. Valida MIME type contra a allowlist oficial (ou subconjunto restrito, ex: apenas imagens).
 * 3. Valida compatibilidade entre extensão do arquivo e MIME type declarado.
 * 4. Valida assinatura binária (Magic Bytes) do `ArrayBuffer`.
 * 5. Retorna nomes sanitizados para exibição e para armazenamento no Storage.
 *
 * @param file Dados do arquivo recebido via multipart/form-data.
 * @param allowedMimeSubset Subconjunto opcional de MIME types permitidos para a operação.
 * @returns Metadados validados e nomes sanitizados prontos para persistência.
 * @throws {AppError} `VALIDATION_ERROR` (400) em qualquer violação de segurança ou formato.
 */
export function validateAttachmentSecurity(
  file: AttachmentFilePayload,
  allowedMimeSubset?: readonly AllowedAttachmentMimeType[]
): ValidatedAttachmentResult {
  const actualByteLength = file.data.byteLength;

  if (
    file.size <= 0 ||
    actualByteLength <= 0 ||
    file.size > MAX_ATTACHMENT_BYTES ||
    actualByteLength > MAX_ATTACHMENT_BYTES
  ) {
    throw new AppError(
      'VALIDATION_ERROR',
      400,
      'O arquivo deve ter tamanho entre 1 byte e 5 MB.'
    );
  }

  if (!isAllowedAttachmentMimeType(file.type)) {
    throw new AppError(
      'VALIDATION_ERROR',
      400,
      'Tipo de arquivo não permitido.'
    );
  }

  if (allowedMimeSubset && !allowedMimeSubset.includes(file.type)) {
    throw new AppError(
      'VALIDATION_ERROR',
      400,
      'Tipo de arquivo não permitido para esta operação.'
    );
  }

  if (!isExtensionCompatibleWithMime(file.name, file.type)) {
    throw new AppError(
      'VALIDATION_ERROR',
      400,
      'Extensão de arquivo incompatível com o tipo de conteúdo declarado.'
    );
  }

  if (!validateMagicBytes(file.data, file.type)) {
    throw new AppError(
      'VALIDATION_ERROR',
      400,
      'Conteúdo binário do arquivo incompatível com o formato declarado.'
    );
  }

  return {
    mimeType: file.type,
    displayName: sanitizeDisplayFileName(file.name),
    storageFileName: sanitizeStorageFileName(file.name),
    sizeBytes: actualByteLength,
  };
}
