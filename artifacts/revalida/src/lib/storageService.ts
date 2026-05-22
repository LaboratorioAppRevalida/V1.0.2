import { supabase } from "./supabase";

// ─── Tipos ────────────────────────────────────────────────────────────────────

export type StorageBucket = "avatars" | "resumos-media" | "news-media";

export type UploadResult =
  | { path: string; publicUrl: string; error: null }
  | { path: null; publicUrl: null; error: string };

type UploadInput = {
  file: File;
  bucket: StorageBucket;
  userId: string;
  /**
   * Quando informado, o path será `{userId}/{slug}.{ext}` e o upload
   * será feito com upsert: true (sobrescreve — ideal para avatares).
   *
   * Quando omitido, gera `{userId}/{timestamp}-{random}.{ext}` com
   * upsert: false (novo arquivo único — ideal para mídias de conteúdo).
   */
  slug?: string;
};

// ─── Constantes ───────────────────────────────────────────────────────────────

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

// ─── Função principal ─────────────────────────────────────────────────────────

/**
 * Sistema único de upload de arquivos para todos os buckets do app.
 *
 * Regras de path:
 *   com slug  →  `{userId}/{slug}.{ext}`            upsert: true
 *   sem slug  →  `{userId}/{timestamp}-{random}.{ext}`  upsert: false
 *
 * Retorna `{ path, publicUrl, error: null }` em caso de sucesso.
 * Retorna `{ path: null, publicUrl: null, error: string }` em caso de falha.
 */
export async function uploadFile({
  file,
  bucket,
  userId,
  slug,
}: UploadInput): Promise<UploadResult> {
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return {
      path: null,
      publicUrl: null,
      error: "Tipo não permitido. Use JPEG, PNG, WebP ou GIF.",
    };
  }

  if (file.size > MAX_SIZE_BYTES) {
    return {
      path: null,
      publicUrl: null,
      error: "Imagem muito grande. Máximo: 5 MB.",
    };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
  const filename = slug
    ? `${slug}.${ext}`
    : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const path = `${userId}/${filename}`;
  const upsert = !!slug;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(path, file, { cacheControl: "3600", upsert, contentType: file.type });

  if (uploadError) {
    return { path: null, publicUrl: null, error: uploadError.message };
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);

  return { path, publicUrl: data.publicUrl, error: null };
}
