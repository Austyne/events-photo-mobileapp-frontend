export async function uploadImageToSupabase(
  fileUri: string,
  eventName: string
): Promise<string> {
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const bucket = process.env.EXPO_PUBLIC_SUPABASE_BUCKET;
  if (!base || !anonKey || !bucket) {
    throw new Error("Set up Supabase Storage in .env.local before uploading photos.");
  }

  const response = await fetch(fileUri);
  const blob = await response.blob();
  const pictureId = Math.random().toString(16).substring(2, 10);
  const folder = eventName.replace(/[^a-zA-Z0-9]/g, "_");
  const path = `${encodeURIComponent(bucket)}/events/${folder}/${pictureId}.jpg`;

  // Supabase and Recall use separate credentials.
  const upload = await fetch(`${base}/storage/v1/object/${path}`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      "Content-Type": "image/jpeg",
    },
    body: blob,
  });
  if (!upload.ok) {
    throw new Error(`Photo upload failed (HTTP ${upload.status})`);
  }
  return `${base}/storage/v1/object/public/${path}`;
}
