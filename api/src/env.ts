import { z } from "zod";
import "dotenv/config";

const EnvSchema = z.object({
  PORT: z.coerce.number().default(8787),
  NODE_ENV: z.string().default("development"),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  DATABASE_URL: z.string().min(1),
  SUPABASE_URL: z.string().min(1),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  SUPABASE_STORAGE_BUCKET: z.string().default("mediaflow-media"),
  SUPABASE_STORAGE_PUBLIC: z.coerce.boolean().default(true),
  SUPABASE_SIGNED_URL_EXPIRES_IN_SECONDS: z.coerce.number().default(60 * 60), // 1 hour

  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN_EDITOR_SECONDS: z.coerce.number().default(60 * 60 * 24), // 1 day
  JWT_EXPIRES_IN_ADMIN_SECONDS: z.coerce.number().default(60 * 60 * 24 * 30), // 30 days

  GROK_API_KEY: z.string().min(1),
  /** xAI Grok model id (e.g. grok-2-vision-latest). */
  GROK_MODEL: z.string().default("grok-2-vision-latest"),
  /** OpenAI-compatible base URL (no trailing path). */
  GROK_API_BASE: z.string().default("https://api.x.ai/v1"),

  N8N_WEBHOOK_URL: z.string().optional(),
  AI_MAX_ATTEMPTS: z.coerce.number().default(3),
  AI_WORKER_INTERVAL_MS: z.coerce.number().default(3000),
  AI_WORKER_CONCURRENCY: z.coerce.number().default(3)
});

export const env = EnvSchema.parse(process.env);

