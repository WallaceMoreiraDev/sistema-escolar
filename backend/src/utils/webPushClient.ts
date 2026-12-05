import { WebPushPayloadDTO } from '@shared/types/notification.types';

/**
 * Engine Web Push 100% Edge-Native para Cloudflare Workers (zero dependências Node).
 * Implementa:
 * - Proteção anti-SSRF via allowlist estrita de provedores oficiais de Push
 * - Autenticação VAPID ES256 (RFC 8292) com `exp <= 12h` (compatível com Apple APNs)
 * - Encriptação de payload `aes128gcm` (RFC 8291 / RFC 8188) via Web Crypto API (`crypto.subtle`)
 */

const ALLOWED_PUSH_HOST_SUFFIXES = [
  '.googleapis.com',
  '.push.apple.com',
  '.push.services.mozilla.com',
  '.notify.windows.com',
  '.push.opera.com',
  '.push.samsungosp.com',
  '.webpush.brave.com',
] as const;

const IPV4_LITERAL_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;
const NUMERIC_HOST_REGEX = /^\d+$/;

/** Record size padrão (4096 bytes) definido para `aes128gcm` (RFC 8188). */
const AES128GCM_RECORD_SIZE = 4096;

/** Expiração do JWT VAPID: 11h59m (43140s), garantindo margem segura <= 12h para Apple APNs. */
const VAPID_JWT_EXPIRY_SECONDS = 43140;

export interface VapidCredentials {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export interface PushTargetSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export type WebPushSendStatus = 'SENT' | 'EXPIRED' | 'BLOCKED_SSRF' | 'FAILED';

export interface WebPushSendResult {
  status: WebPushSendStatus;
  statusCode?: number;
}

export interface SendWebPushOptions {
  ttl?: number;
  urgency?: 'very-low' | 'low' | 'normal' | 'high';
}

/**
 * Codifica um `Uint8Array` em string Base64URL sem padding (`=`), compatível com Cloudflare Workers.
 */
export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * Decodifica uma string Base64URL (com ou sem padding) em `Uint8Array`.
 */
export function base64UrlDecode(input: string): Uint8Array {
  const normalized = input.trim().replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLength);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Concatena múltiplos `Uint8Array` em um único buffer contíguo.
 */
function concatUint8Arrays(...arrays: Uint8Array[]): Uint8Array {
  const totalLength = arrays.reduce((acc, arr) => acc + arr.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const arr of arrays) {
    result.set(arr, offset);
    offset += arr.length;
  }
  return result;
}

/**
 * Retorna um `ArrayBuffer` limpo correspondente exatamente à fatia do `Uint8Array`
 * (evita desalinhamento de `byteOffset` exigido por `crypto.subtle` em TypeScript estrito).
 */
function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

/**
 * Proteção Anti-SSRF rigorosa para endpoints Web Push.
 * Aceita apenas URLs HTTPS válidas, sem credenciais, na porta padrão (443),
 * bloqueando `localhost`, IPs literais e domínios fora da allowlist de provedores oficiais de Push.
 *
 * @param endpoint URL do endpoint Web Push fornecido pelo navegador do usuário.
 * @returns `true` se o endpoint for considerado seguro e pertencente a provedor oficial.
 */
export function isAllowedPushEndpoint(endpoint: string): boolean {
  if (!endpoint || typeof endpoint !== 'string') {
    return false;
  }
  const trimmed = endpoint.trim();
  if (trimmed.length > 2048 || /\s/.test(trimmed)) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') {
    return false;
  }
  if (parsed.username || parsed.password) {
    return false;
  }
  if (parsed.port !== '' && parsed.port !== '443') {
    return false;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.includes(':') ||
    hostname.startsWith('[') ||
    IPV4_LITERAL_REGEX.test(hostname) ||
    NUMERIC_HOST_REGEX.test(hostname)
  ) {
    return false;
  }

  return ALLOWED_PUSH_HOST_SUFFIXES.some(
    (suffix) => hostname.endsWith(suffix) && hostname.length > suffix.length
  );
}

/**
 * Gera o cabeçalho `Authorization: vapid t=<jwt>, k=<publicKey>` assinado com ES256 (RFC 8292).
 *
 * @param endpoint URL completa do serviço de push (extrai-se o `origin` como `aud`).
 * @param vapid Credenciais VAPID (chave pública 65 bytes, chave privada 32 bytes e subject).
 * @returns String pronta para o cabeçalho HTTP `Authorization`.
 */
export async function buildVapidAuthorizationHeader(
  endpoint: string,
  vapid: VapidCredentials
): Promise<string> {
  const pubBytes = base64UrlDecode(vapid.publicKey);
  const privBytes = base64UrlDecode(vapid.privateKey);

  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error('INVALID_VAPID_PUBLIC_KEY');
  }
  if (privBytes.length !== 32) {
    throw new Error('INVALID_VAPID_PRIVATE_KEY');
  }

  const x = base64UrlEncode(pubBytes.subarray(1, 33));
  const y = base64UrlEncode(pubBytes.subarray(33, 65));
  const d = base64UrlEncode(privBytes);

  const signingKey = await crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x,
      y,
      d,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const audience = new URL(endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + VAPID_JWT_EXPIRY_SECONDS;

  const encoder = new TextEncoder();
  const headerB64 = base64UrlEncode(
    encoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))
  );
  const payloadB64 = base64UrlEncode(
    encoder.encode(JSON.stringify({ aud: audience, exp, sub: vapid.subject }))
  );

  const signingInput = encoder.encode(`${headerB64}.${payloadB64}`);
  const signatureBuffer = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey,
    toExactArrayBuffer(signingInput)
  );

  const signatureB64 = base64UrlEncode(new Uint8Array(signatureBuffer));
  const jwt = `${headerB64}.${payloadB64}.${signatureB64}`;

  return `vapid t=${jwt}, k=${vapid.publicKey.trim()}`;
}

/**
 * Encripta um payload JSON conforme RFC 8291 / RFC 8188 (`Content-Encoding: aes128gcm`),
 * retornando o corpo binário pronto para envio ao endpoint Web Push.
 *
 * Estrutura do corpo binário retornado:
 * `salt(16) || rs(4, big-endian 4096) || idlen(1, 65) || as_public(65) || ciphertext`
 *
 * @param payload Objeto JSON do contrato `WebPushPayloadDTO`.
 * @param clientP256dh Chave pública P-256 do navegador (65 bytes base64url).
 * @param clientAuth Segredo de autenticação do navegador (16 bytes base64url).
 */
export async function encryptWebPushPayload(
  payload: WebPushPayloadDTO,
  clientP256dh: string,
  clientAuth: string
): Promise<Uint8Array> {
  const uaPublic = base64UrlDecode(clientP256dh);
  const authSecret = base64UrlDecode(clientAuth);

  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error('INVALID_CLIENT_P256DH');
  }
  if (authSecret.length !== 16) {
    throw new Error('INVALID_CLIENT_AUTH');
  }

  // 1. Par de chaves efêmero ECDH P-256 do Application Server (AS)
  const asKeyPair = (await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  )) as CryptoKeyPair;

  const asPublicRaw = (await crypto.subtle.exportKey(
    'raw',
    asKeyPair.publicKey
  )) as ArrayBuffer;
  const asPublic = new Uint8Array(asPublicRaw);

  // 2. Importação da chave pública do User Agent (UA) e derivação do segredo ECDH
  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    toExactArrayBuffer(uaPublic),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const ecdhParams = {
    name: 'ECDH',
    public: uaPublicKey,
  } as unknown as SubtleCryptoDeriveKeyAlgorithm;

  const sharedSecretBits = await crypto.subtle.deriveBits(
    ecdhParams,
    asKeyPair.privateKey,
    256
  );

  // 3. RFC 8291 Seção 3.3: IKM = HKDF(salt=auth_secret, IKM=ecdh_secret, info="WebPush: info\0" || ua_public || as_public, L=32)
  const encoder = new TextEncoder();
  const keyInfo = concatUint8Arrays(
    encoder.encode('WebPush: info\0'),
    uaPublic,
    asPublic
  );

  const sharedSecretHkdfKey = await crypto.subtle.importKey(
    'raw',
    sharedSecretBits,
    'HKDF',
    false,
    ['deriveBits']
  );

  const ikmBits = await crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: toExactArrayBuffer(authSecret),
      info: toExactArrayBuffer(keyInfo),
    },
    sharedSecretHkdfKey,
    256
  );

  // 4. RFC 8291 Seção 3.4 / RFC 8188: derivação de CEK (16 bytes) e NONCE (12 bytes) com salt aleatório de 16 bytes
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const ikmHkdfKey = await crypto.subtle.importKey(
    'raw',
    ikmBits,
    'HKDF',
    false,
    ['deriveBits']
  );

  const cekInfo = encoder.encode('Content-Encoding: aes128gcm\0');
  const nonceInfo = encoder.encode('Content-Encoding: nonce\0');

  const [cekBits, nonceBits] = await Promise.all([
    crypto.subtle.deriveBits(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: toExactArrayBuffer(salt),
        info: toExactArrayBuffer(cekInfo),
      },
      ikmHkdfKey,
      128
    ),
    crypto.subtle.deriveBits(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: toExactArrayBuffer(salt),
        info: toExactArrayBuffer(nonceInfo),
      },
      ikmHkdfKey,
      96
    ),
  ]);

  // 5. Criptografia AES-128-GCM sobre `UTF8(JSON) || 0x02` (delimitador de registro final)
  const plaintext = encoder.encode(JSON.stringify(payload));
  const paddedPlaintext = concatUint8Arrays(plaintext, new Uint8Array([0x02]));

  const cekKey = await crypto.subtle.importKey(
    'raw',
    cekBits,
    { name: 'AES-GCM' },
    false,
    ['encrypt']
  );

  const ciphertextBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: nonceBits,
      tagLength: 128,
    },
    cekKey,
    toExactArrayBuffer(paddedPlaintext)
  );

  // 6. Cabeçalho binário aes128gcm: salt(16) || rs(4) || idlen(1) || as_public(65)
  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  const view = new DataView(header.buffer);
  view.setUint32(16, AES128GCM_RECORD_SIZE, false);
  header[20] = asPublic.length; // 65
  header.set(asPublic, 21);

  return concatUint8Arrays(header, new Uint8Array(ciphertextBuffer));
}

/**
 * Envia uma notificação Web Push criptografada (RFC 8291 + RFC 8292) para um dispositivo.
 * Jamais registra `endpoint`, `p256dh`, `auth` ou `VAPID_PRIVATE_KEY` em logs.
 *
 * @param target Dados da assinatura do dispositivo (`endpoint`, `p256dh`, `auth`).
 * @param payload Mensagem estruturada a ser exibida pelo Service Worker.
 * @param vapid Credenciais VAPID do servidor.
 * @param options Opções de TTL e urgência HTTP.
 * @returns Classificação segura do envio (`SENT`, `EXPIRED`, `BLOCKED_SSRF` ou `FAILED`).
 */
export async function sendWebPushNotification(
  target: PushTargetSubscription,
  payload: WebPushPayloadDTO,
  vapid: VapidCredentials,
  options: SendWebPushOptions = {}
): Promise<WebPushSendResult> {
  if (!isAllowedPushEndpoint(target.endpoint)) {
    return { status: 'BLOCKED_SSRF' };
  }

  try {
    const [authorizationHeader, encryptedBody] = await Promise.all([
      buildVapidAuthorizationHeader(target.endpoint, vapid),
      encryptWebPushPayload(payload, target.p256dh, target.auth),
    ]);

    const ttl = options.ttl ?? 86400;
    const urgency = options.urgency ?? 'normal';

    const response = await fetch(target.endpoint, {
      method: 'POST',
      headers: {
        Authorization: authorizationHeader,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: String(ttl),
        Urgency: urgency,
      },
      body: toExactArrayBuffer(encryptedBody),
    });

    if (response.status === 200 || response.status === 201 || response.status === 202) {
      return { status: 'SENT', statusCode: response.status };
    }

    if (response.status === 404 || response.status === 410) {
      return { status: 'EXPIRED', statusCode: response.status };
    }

    return { status: 'FAILED', statusCode: response.status };
  } catch {
    return { status: 'FAILED' };
  }
}
