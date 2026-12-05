import { z } from "zod";

export const envSchema = z.object({
  SUPABASE_URL: z.string().url("SUPABASE_URL must be a valid URL"),
  SUPABASE_ANON_KEY: z.string().min(1, "SUPABASE_ANON_KEY is required"),
  GEMINI_API_KEY: z.string().optional(),
  /**
   * Chave administrativa do Supabase (Admin SDK).
   * Opcional no boot local. ESTRITAMENTE PROIBIDA em respostas/consultas HTTP de clientes (GEMINI.md Seção 2):
   * autorizada EXCLUSIVAMENTE para background jobs (`scheduled` Cron Triggers e despacho assíncrono
   * interno de Web Push via `executionCtx.waitUntil`, nunca retornando dados ou chaves de outros usuários).
   */
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  /**
   * Chave pública VAPID (P-256 descomprimida, 65 bytes em base64url) para subscrição Web Push no cliente.
   */
  VAPID_PUBLIC_KEY: z.string().min(40).optional(),
  /**
   * Chave privada VAPID (P-256, 32 bytes em base64url) para assinatura ES256 (RFC 8292).
   * SECRET: jamais logar ou retornar na API.
   */
  VAPID_PRIVATE_KEY: z.string().min(20).optional(),
  /**
   * Identificador de contato VAPID exigido pela RFC 8292 e Apple APNs (ex: `mailto:contato@prumo.app`).
   */
  VAPID_SUBJECT: z.string().min(5).optional(),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(env: unknown): EnvConfig {
  const mergedEnv = {
    ...(typeof process !== 'undefined' && process.env ? process.env : {}),
    ...(typeof env === 'object' && env !== null ? env : {}),
  };

  const parsed = envSchema.safeParse(mergedEnv);
  if (!parsed.success) {
    console.error("Invalid environment variables:", parsed.error.flatten());
    throw new Error("Invalid environment variables");
  }
  return parsed.data;
}
