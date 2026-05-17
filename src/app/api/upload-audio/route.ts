import { createClient } from '@supabase/supabase-js';

const BUCKET = 'meeting-audio';

export async function POST(request: Request) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!url || !key) {
      return Response.json({ error: 'Supabase not configured' }, { status: 503 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const projectId = formData.get('projectId') as string | null;

    if (!file) {
      return Response.json({ error: 'No file provided' }, { status: 400 });
    }

    const supabase = createClient(url, key);

    // Ensure bucket exists (creates only if missing, ignores if already there)
    const { data: buckets } = await supabase.storage.listBuckets();
    const bucketExists = buckets?.some((b) => b.name === BUCKET);
    if (!bucketExists) {
      await supabase.storage.createBucket(BUCKET, { public: false });
    }

    const ext = file.type.includes('ogg') ? 'ogg' : 'webm';
    const path = `${projectId ?? 'unknown'}/${Date.now()}.${ext}`;

    const bytes = await file.arrayBuffer();
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, bytes, { contentType: file.type, upsert: false });

    if (uploadError) {
      console.error('[upload-audio]', uploadError);
      return Response.json({ error: uploadError.message }, { status: 500 });
    }

    const { data: signed } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(path, 60 * 60 * 24 * 365); // 1-year URL

    return Response.json({ url: signed?.signedUrl ?? null, path });
  } catch (err) {
    console.error('[upload-audio]', err);
    return Response.json(
      { error: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 }
    );
  }
}
