import { createClient } from "@supabase/supabase-js";
import { env } from "../env";

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const signedUrlCache = new Map<string, { value: string; expiresAt: number }>();

function sanitizePathSegment(s: string) {
  return s.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export async function uploadToBucket(params: {
  folder: string;
  fileBuffer: Buffer;
  fileName: string;
  contentType: string;
}) {
  const safeName = sanitizePathSegment(params.fileName);
  const storagePath = `${sanitizePathSegment(params.folder)}/${safeName}`;

  const { error } = await supabase.storage.from(env.SUPABASE_STORAGE_BUCKET).upload(storagePath, params.fileBuffer, {
    contentType: params.contentType,
    upsert: false,
  });

  if (error) throw error;

  const { data } = supabase.storage.from(env.SUPABASE_STORAGE_BUCKET).getPublicUrl(storagePath);
  return {
    storagePath,
    publicUrl: data.publicUrl,
  };
}

export async function getPublicUrl(storagePath: string) {
  const { data } = supabase.storage.from(env.SUPABASE_STORAGE_BUCKET).getPublicUrl(storagePath);
  return data.publicUrl;
}

export async function moveInBucket(fromPath: string, toPath: string) {
  const { error } = await supabase.storage.from(env.SUPABASE_STORAGE_BUCKET).move(fromPath, toPath);
  if (error) throw error;
}

export async function removeManyFromBucket(storagePaths: string[]) {
  const uniquePaths = Array.from(new Set(storagePaths.map((p) => p.trim()).filter(Boolean)));
  if (uniquePaths.length === 0) return;
  const { error } = await supabase.storage.from(env.SUPABASE_STORAGE_BUCKET).remove(uniquePaths);
  if (error) throw error;
}

export async function getSignedUrl(storagePath: string, expiresInSeconds = 60 * 60 * 24) {
  const cacheKey = `${storagePath}:${expiresInSeconds}`;
  const cached = signedUrlCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const { data, error } = await supabase.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);
  if (error) throw error;
  signedUrlCache.set(cacheKey, {
    value: data.signedUrl,
    // Refresh slightly before expiry to avoid stale URLs during render.
    expiresAt: Date.now() + Math.max(5_000, expiresInSeconds * 1000 - 10_000),
  });
  return data.signedUrl;
}

