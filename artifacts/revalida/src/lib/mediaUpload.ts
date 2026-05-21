import { supabase } from "./supabase";

const BUCKET = "resumos-media";
const MAX_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export async function uploadResumoImage(
  file: File,
): Promise<{ url: string | null; error: string | null }> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return { url: null, error: "Tipo não permitido. Use JPEG, PNG, WEBP ou GIF." };
  }
  if (file.size > MAX_SIZE_BYTES) {
    return { url: null, error: "Imagem muito grande. Máximo: 5 MB." };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const doUpload = () =>
    supabase.storage
      .from(BUCKET)
      .upload(fileName, file, { cacheControl: "3600", upsert: false });

  let { error: uploadError } = await doUpload();

  if (uploadError) {
    const msg = uploadError.message?.toLowerCase() ?? "";
    if (msg.includes("bucket") || msg.includes("not found")) {
      await supabase.storage.createBucket(BUCKET, { public: true });
      const retry = await doUpload();
      uploadError = retry.error;
    }
  }

  if (uploadError) return { url: null, error: uploadError.message };

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(fileName);
  return { url: data.publicUrl, error: null };
}
