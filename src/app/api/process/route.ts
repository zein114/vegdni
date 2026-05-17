import { generateText } from 'ai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import type { ProcessedMeeting } from '@/lib/types';

const SYSTEM = `You are a meeting analysis AI. Analyze the meeting transcript and return ONLY valid JSON — no markdown, no code blocks, just the raw JSON object.

CRITICAL RULE: Extract information ONLY from the transcript labelled "Meeting transcript" below. Never include content from the "Project context" section in any field — that context is background reference only. If something is not explicitly stated in the current transcript, do not include it.

The JSON must exactly match this structure:
{
  "summary": "2-3 sentence summary of THIS meeting only",
  "language": "detected language code: en, fr, ar, or mixed",
  "keyPoints": ["point 1", "point 2"],
  "decisions": [{ "description": "what was decided", "rationale": "why" }],
  "tasks": [{ "description": "what to do", "assignee": "person name or empty string", "deadline": "deadline mentioned or empty string" }],
  "blockers": ["blocker description"],
  "technologies": ["tech name"],
  "speakers": ["speaker name"]
}

Extract all action items as tasks. Identify the person responsible when mentioned. Be thorough. Only use the current transcript.`;

export async function POST(request: Request) {
  try {
    const { transcript, projectContext } = (await request.json()) as {
      transcript: string;
      projectContext?: string;
    };

    if (!transcript?.trim()) {
      return Response.json({ error: 'No transcript provided' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return Response.json({ error: 'GEMINI_API_KEY not configured' }, { status: 503 });
    }

    const google = createGoogleGenerativeAI({ apiKey });

    const contextSection = projectContext
      ? `\n\n---\nPROJECT CONTEXT (background reference only — do NOT extract from this):\n${projectContext}\n---`
      : '';

    const { text } = await generateText({
      model: google('gemini-2.5-flash'),
      system: SYSTEM,
      prompt: `${contextSection}\n\nMEETING TRANSCRIPT TO ANALYZE (extract ONLY from this):\n${transcript}`,
    });

    // Strip markdown code fences if Gemini wraps the JSON
    const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    let parsed: ProcessedMeeting;
    try {
      parsed = JSON.parse(cleaned) as ProcessedMeeting;
    } catch {
      console.error('[process] Gemini response not valid JSON:', cleaned);
      return Response.json({ error: `AI returned invalid JSON: ${cleaned.slice(0, 200)}` }, { status: 500 });
    }

    return Response.json(parsed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Processing failed';
    console.error('[process]', err);
    return Response.json({ error: message }, { status: 500 });
  }
}
