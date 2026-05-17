import { spawnSync } from 'child_process';
import { writeFileSync, unlinkSync } from 'fs';
import path from 'path';
import os from 'os';

export const runtime = 'nodejs';

// Uses locally installed openai-whisper via Python subprocess.
// Install with: pip install openai-whisper --break-system-packages
//          and: sudo apt install ffmpeg

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const model = (formData.get('model') as string) || 'base';

    if (!file) {
      return Response.json({ error: 'No file provided' }, { status: 400 });
    }

    const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const ext = file.name.split('.').pop()?.toLowerCase() || 'webm';
    const audioPath = path.join(os.tmpdir(), `w_audio_${uid}.${ext}`);
    const scriptPath = path.join(os.tmpdir(), `w_script_${uid}.py`);

    const pythonScript = `
import sys, json
try:
    import whisper
    m = whisper.load_model(${JSON.stringify(model)})
    r = m.transcribe(sys.argv[1])
    print(json.dumps({"text": r["text"].strip()}))
except ImportError:
    print(json.dumps({"error": "not_installed"}))
except Exception as e:
    print(json.dumps({"error": str(e)}))
`;

    const bytes = await file.arrayBuffer();
    writeFileSync(audioPath, Buffer.from(bytes));
    writeFileSync(scriptPath, pythonScript);

    const proc = spawnSync('python3', [scriptPath, audioPath], {
      timeout: 300_000,     // 5 min — long recordings can take time
      encoding: 'utf-8',
      maxBuffer: 10 * 1024 * 1024,
    });

    // Cleanup temp files immediately
    try { unlinkSync(audioPath); } catch { /* ignore */ }
    try { unlinkSync(scriptPath); } catch { /* ignore */ }

    if (proc.error) throw proc.error;

    const stdout = proc.stdout?.trim();
    if (!stdout) {
      const stderr = proc.stderr?.trim();
      throw new Error(stderr || 'Whisper produced no output');
    }

    let parsed: { text?: string; error?: string };
    try {
      parsed = JSON.parse(stdout) as { text?: string; error?: string };
    } catch {
      throw new Error(`Unexpected output: ${stdout.slice(0, 200)}`);
    }

    if (parsed.error === 'not_installed') {
      return Response.json({
        error:
          'Whisper is not installed.\n' +
          'Run: pip install openai-whisper --break-system-packages\n' +
          'And: sudo apt install ffmpeg',
      }, { status: 503 });
    }

    if (parsed.error) throw new Error(parsed.error);

    const transcript = parsed.text?.trim() || '';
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
