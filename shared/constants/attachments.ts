/**
 * Única Fonte da Verdade (SSOT) para regras de segurança, limites e formatos de anexos
 * compartilhada entre Backend e Frontend (GEMINI.md Seção 1 e Seção 4).
 *
 * Estritamente alinhada aos 14 MIME types permitidos nos buckets privados
 * `eventos-anexos` e `mural-anexos` do Supabase Storage.
 * Tipos executáveis ou scriptáveis (.svg, .html, .js, .exe, .sh) são terminantemente proibidos.
 */

/** Limite máximo por arquivo individual e cota cumulativa por evento ou aviso (5 MB). */
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

/** Allowlist estrita dos 14 MIME types permitidos nos buckets privados do sistema. */
export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  // Imagens
  'image/jpeg',
  'image/png',
  'image/webp',
  // PDF
  'application/pdf',
  // Word
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  // PowerPoint
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint',
  // Excel / CSV
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
  // Texto simples
  'text/plain',
  // Compactados
  'application/zip',
  'application/x-zip-compressed',
] as const;

export type AllowedAttachmentMimeType = (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number];

/** Mapeamento estrito de extensões permitidas por MIME type (defesa contra spoofing). */
export const ALLOWED_ATTACHMENT_EXTENSIONS_BY_MIME: Record<
  AllowedAttachmentMimeType,
  readonly string[]
> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/msword': ['.doc'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
  'application/vnd.ms-powerpoint': ['.ppt'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
  'application/vnd.ms-excel': ['.xls'],
  'text/csv': ['.csv'],
  'text/plain': ['.txt'],
  'application/zip': ['.zip'],
  'application/x-zip-compressed': ['.zip'],
} as const;

/** Lista única de extensões permitidas (lowercase com ponto inicial). */
export const ALLOWED_ATTACHMENT_EXTENSIONS: readonly string[] = Array.from(
  new Set(Object.values(ALLOWED_ATTACHMENT_EXTENSIONS_BY_MIME).flat())
);

/**
 * Apenas imagens seguras e PDFs podem ser abertos com disposição `inline`.
 * Demais tipos (Office, TXT, CSV, ZIP) devem sempre forçar `Content-Disposition: attachment`.
 */
export const INLINE_SAFE_ATTACHMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export type InlineSafeAttachmentMimeType = (typeof INLINE_SAFE_ATTACHMENT_MIME_TYPES)[number];

/** Atributo `accept` pronto para uso em `<input type="file">` no Frontend. */
export const ATTACHMENT_ACCEPT_ATTRIBUTE = [
  ...ALLOWED_ATTACHMENT_EXTENSIONS,
  ...ALLOWED_ATTACHMENT_MIME_TYPES,
].join(',');

/**
 * Verifica se o MIME type declarado pertence à allowlist oficial de anexos.
 */
export function isAllowedAttachmentMimeType(
  mimeType: string
): mimeType is AllowedAttachmentMimeType {
  return (ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes(mimeType);
}

/**
 * Extrai a extensão final do nome de arquivo em lowercase (incluindo o ponto),
 * retornando string vazia caso o arquivo não possua extensão válida.
 */
export function getFileExtension(fileName: string): string {
  const trimmed = fileName.trim();
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === trimmed.length - 1) {
    return '';
  }
  return trimmed.slice(lastDot).toLowerCase();
}

/**
 * Verifica se o MIME type é permitido e se a extensão do nome de arquivo é compatível com ele.
 */
export function isExtensionCompatibleWithMime(fileName: string, mimeType: string): boolean {
  if (!isAllowedAttachmentMimeType(mimeType)) {
    return false;
  }
  const ext = getFileExtension(fileName);
  if (!ext) {
    return false;
  }
  return ALLOWED_ATTACHMENT_EXTENSIONS_BY_MIME[mimeType].includes(ext);
}

/**
 * Verifica se o MIME type é seguro para visualização `inline` no navegador (apenas imagens e PDF).
 */
export function isInlineSafeAttachmentMimeType(
  mimeType: string
): mimeType is InlineSafeAttachmentMimeType {
  return (INLINE_SAFE_ATTACHMENT_MIME_TYPES as readonly string[]).includes(mimeType);
}
