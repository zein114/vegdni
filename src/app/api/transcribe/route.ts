import Groq from 'groq-sdk';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return Response.json({ error: 'No file provided' }, { status: 400 });
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return Response.json({ error: 'GROQ_API_KEY not configured' }, { status: 503 });
    }

    const groq = new Groq({ apiKey });

    const transcription = await groq.audio.transcriptions.create({
      file,
      model: 'whisper-large-v3-turbo',
      response_format: 'json',
    });

    const transcript = transcription.text?.trim() || '';
    if (!transcript) {
      return Response.json(
        { error: "Couldn't transcribe anything — the audio may be silent or too short." },
        { status: 422 }
      );
    }

    return Response.json({ transcript });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[transcribe]', msg);
    return Response.json({ error: msg }, { status: 500 });
  }
}
