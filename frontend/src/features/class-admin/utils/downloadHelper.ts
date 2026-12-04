import { isSafeUrl } from '@/utils/urlSecurity';

/**
 * Parâmetros para execução de download seguro e multiplataforma de arquivos privados.
 */
export interface DownloadFileSafelyParams {
  /** URL assinada padrão do arquivo (ex: visualização inline ou download padrão). */
  url?: string | null;
  /** URL assinada com `Content-Disposition: attachment` forçado pelo Supabase Storage. */
  forceDownloadUrl?: string | null;
  /** Nome sugerido para salvamento do arquivo no dispositivo do usuário. */
  filename: string;
  /** MIME type oficial do arquivo (auxilia na criação de File para Web Share API no iOS). */
  mimeType?: string;
}

/**
 * Detecta se o ambiente atual é um PWA rodando em modo standalone no iOS / iPadOS.
 */
function isIOSStandalonePWA(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }

  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  if (!isIOS) {
    return false;
  }

  const navWithStandalone = navigator as Navigator & { standalone?: boolean };
  const isStandaloneDisplay =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;

  return Boolean(navWithStandalone.standalone || isStandaloneDisplay);
}

/**
 * Aciona um elemento âncora invisível para download de arquivo no navegador.
 *
 * @param href URL segura (Blob local ou URL assinada com Content-Disposition: attachment).
 * @param filename Nome sugerido para o arquivo salvo.
 */
function clickDownloadAnchor(href: string, filename?: string): void {
  const link = document.createElement('a');
  link.href = href;
  if (filename) {
    link.download = filename;
  }
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Realiza o download real e multiplataforma (PC, Android e PWA iOS) de anexos privados
 * sem navegar a aba atual nem abrir URLs cruas do Supabase Storage em outra guia.
 *
 * Estratégia:
 * 1. Valida as URLs recebidas contra protocolos inseguros via `isSafeUrl`.
 * 2. Busca o binário via `fetch` (priorizando `forceDownloadUrl`) e converte em `Blob`.
 * 3. Em PWA iOS standalone com suporte à Web Share API de arquivos (`navigator.canShare`),
 *    invoca `navigator.share({ files })` para salvar diretamente em Fotos/Arquivos sem sair do app.
 *    Trata `AbortError` silenciosamente caso o usuário cancele o menu nativo.
 * 4. Em Desktop, Android e demais navegadores, cria um Object URL de mesma origem (`URL.createObjectURL`)
 *    para que o atributo `download` seja respeitado 100% das vezes, revogando o recurso após 10s.
 * 5. Em fallback de erro de rede/CORS no `fetch`, utiliza prioritariamente `forceDownloadUrl`
 *    (com `Content-Disposition: attachment` do servidor) via âncora segura.
 *
 * @param params URLs, nome do arquivo e MIME type para download.
 */
export async function downloadFileSafely({
  url,
  forceDownloadUrl,
  filename,
  mimeType,
}: DownloadFileSafelyParams): Promise<void> {
  const safeForceUrl = forceDownloadUrl && isSafeUrl(forceDownloadUrl) ? forceDownloadUrl : null;
  const safeInlineUrl = url && isSafeUrl(url) ? url : null;
  const targetFetchUrl = safeForceUrl || safeInlineUrl;

  if (!targetFetchUrl) {
    throw new Error('URL de download inválida ou bloqueada por segurança.');
  }

  const safeFilename = filename.trim() || 'anexo';

  try {
    const response = await fetch(targetFetchUrl);
    if (!response.ok) {
      throw new Error(`Falha HTTP ${response.status} ao baixar arquivo.`);
    }

    const blob = await response.blob();
    const resolvedMimeType = mimeType || blob.type || 'application/octet-stream';

    // Tratamento dedicado para PWA instalado no iOS (iPhone/iPad)
    if (isIOSStandalonePWA() && typeof navigator.share === 'function') {
      const shareFile = new File([blob], safeFilename, { type: resolvedMimeType });
      const shareData: ShareData = {
        files: [shareFile],
        title: safeFilename,
      };

      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [shareFile] })) {
        try {
          await navigator.share(shareData);
          return;
        } catch (shareError) {
          // Usuário fechou a folha de compartilhamento do iOS voluntariamente
          if (shareError instanceof DOMException && shareError.name === 'AbortError') {
            return;
          }
          // Outros erros seguem para o fallback de Blob URL
        }
      }
    }

    // Desktop / Android / Fallback Blob (mesma origem -> atributo download sempre respeitado)
    const blobUrl = URL.createObjectURL(blob);
    clickDownloadAnchor(blobUrl, safeFilename);
    window.setTimeout(() => {
      URL.revokeObjectURL(blobUrl);
    }, 10_000);
  } catch {
    // Fallback em caso de bloqueio de CORS ou instabilidade no fetch:
    // Prioriza forceDownloadUrl (Content-Disposition: attachment do Supabase Storage)
    // para iniciar o download sem navegar a aba para uma visualização crua.
    const fallbackUrl = safeForceUrl || safeInlineUrl;
    if (!fallbackUrl) {
      throw new Error('Não foi possível baixar o arquivo.');
    }
    clickDownloadAnchor(fallbackUrl, safeFilename);
  }
}

/**
 * Aciona o download seguro de um arquivo no navegador utilizando um elemento âncora invisível.
 * Mantido para compatibilidade legada; prefira `downloadFileSafely` para downloads multiplataforma.
 *
 * @param url URL do arquivo ou URL assinada temporária para download.
 * @param filename Nome opcional com o qual o arquivo deve ser salvo.
 */
export function triggerFileDownload(url: string, filename?: string): void {
  if (!isSafeUrl(url)) {
    return;
  }
  clickDownloadAnchor(url, filename);
}
