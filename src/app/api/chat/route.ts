import { streamText } from 'ai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';

export async function POST(request: Request) {
  const { messages, projectMemory } = (await request.json()) as {
    messages: Array<{ role: 'user' | 'assistant'; content: string }>;
    projectMemory?: string;
  };

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json({ error: 'GEMINI_API_KEY not configured' }, { status: 503 });
  }

  const google = createGoogleGenerativeAI({ apiKey });

  const systemPrompt = `You are an intelligent project memory assistant. You have access to all meeting records for this team project and can answer questions about decisions, tasks, blockers, technologies, and project history.

Answer questions concisely and accurately based on the project memory provided. When referencing specific meetings, mention when they happened. If asked in a specific language, respond in that language.

${projectMemory ? `\n--- PROJECT MEMORY ---\n${projectMemory}\n--- END MEMORY ---` : ''}`;

  const result = streamText({
    model: google('gemini-1.5-flash'),
    system: systemPrompt,
    messages,
  });

  return result.toTextStreamResponse();
}
