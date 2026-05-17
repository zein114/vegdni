import { generateText } from 'ai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';

// Mime types Gemini supports for audio
type AudioMime =
  | 'audio/webm'
  | 'audio/mp3'
  | 'audio/mpeg'
  | 'audio/wav'
  | 'audio/ogg'
  | 'audio/mp4'
  | 'audio/x-m4a'
  | 'audio/aac'
  | 'audio/flac';

function toAudioMime(raw: string): AudioMime {
  const known: AudioMime[] = [
    'audio/webm', 'audio/mp3', 'audio/mpeg', 'audio/wav',
    'audio/ogg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/flac',
  ];
  return known.find((m) => raw.startsWith(m)) ?? 'audio/webm';
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get('file') as File | null;

  if (!file) {
    return Response.json({ error: 'No file provided' }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json({ error: 'GEMINI_API_KEY not configured' }, { status: 503 });
  }

  const google = createGoogleGenerativeAI({ apiKey });
  const bytes = await file.arrayBuffer();
  const base64 = Buffer.from(bytes).toString('base64');
  const mimeType = toAudioMime(file.type || 'audio/webm');

  const { text } = await generateText({
    model: google('gemini-1.5-flash'),
    messages: [
      {
        role: 'user',
        content: [
          { type: 'file', data: base64, mediaType: mimeType },
          {
            type: 'text',
            text: 'Transcribe this audio recording accurately and completely. Preserve speaker names if identifiable (e.g. "Ahmed: Hello…"). Return only the transcript — no commentary, no timestamps.',
          },
        ],
      },
    ],
  });

  return Response.json({ transcript: text });
}
