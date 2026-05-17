import { generateText } from 'ai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import type { ProcessedMeeting } from '@/lib/types';

const SYSTEM = `You are a meeting analysis AI. Analyze the meeting transcript and return ONLY valid JSON — no markdown, no code blocks, just the raw JSON object.

The JSON must exactly match this structure:
{
  "summary": "2-3 sentence summary",
  "language": "detected language code: en, fr, ar, or mixed",
  "keyPoints": ["point 1", "point 2"],
  "decisions": [{ "description": "what was decided", "rationale": "why" }],
  "tasks": [{ "description": "what to do", "assignee": "person name or empty string", "deadline": "deadline mentioned or empty string" }],
  "blockers": ["blocker description"],
  "technologies": ["tech name"],
  "speakers": ["speaker name"]
}

Extract all action items as tasks. Identify the person responsible when mentioned. Be thorough.`;

export async function POST(request: Request) {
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
    ? `\n\nProject context from previous meetings:\n${projectContext}`
    : '';

  const { text } = await generateText({
    model: google('gemini-1.5-flash'),
    system: SYSTEM,
    prompt: `Meeting transcript:${contextSection}\n\n${transcript}`,
  });

  // Strip markdown code fences if Gemini wraps the JSON
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  let parsed: ProcessedMeeting;
  try {
    parsed = JSON.parse(cleaned) as ProcessedMeeting;
  } catch {
    return Response.json({ error: 'Failed to parse AI response' }, { status: 500 });
  }

  return Response.json(parsed);
}
