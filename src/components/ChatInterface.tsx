'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Loader2, Bot, User, Sparkles } from 'lucide-react';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

const EXAMPLE_PROMPTS = [
  'Why did we choose Supabase?',
  'What tasks are still incomplete?',
  'Who is responsible for the authentication?',
  'What was the main blocker we faced?',
  'Summarize all decisions made so far',
  'What tools and technologies are we using?',
];

interface Props {
  projectMemory: string;
}

export default function ChatInterface({ projectMemory }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [noApiKey, setNoApiKey] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = useCallback(
    async (text: string) => {
      if (!text.trim() || isLoading) return;
      const userMsg: Message = { role: 'user', content: text };
      const next = [...messages, userMsg];
      setMessages(next);
      setInput('');
      setIsLoading(true);
      setNoApiKey(false);

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: next, projectMemory }),
        });

        if (!res.ok) {
          const data = await res.json();
          if (data.error?.includes('GEMINI_API_KEY')) setNoApiKey(true);
          throw new Error(data.error ?? 'Chat failed');
        }

        const reader = res.body!.getReader();
        const decoder = new TextDecoder();
        let assistant = '';

        setMessages((prev) => [...prev, { role: 'assistant', content: '' }]);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          assistant += decoder.decode(value, { stream: true });
          setMessages((prev) => [...prev.slice(0, -1), { role: 'assistant', content: assistant }]);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Something went wrong';
        setMessages((prev) => [...prev, { role: 'assistant', content: `Error: ${msg}` }]);
      } finally {
        setIsLoading(false);
      }
    },
    [messages, projectMemory, isLoading]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); }
  };

  return (
    <div className="flex h-full flex-col">
      {messages.length === 0 && (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-12 fade-in">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-900/20">
            <Sparkles className="h-8 w-8 text-blue-500" />
          </div>
          <div className="text-center">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">Ask your project anything</h3>
            <p className="mt-2 text-sm text-slate-400 dark:text-slate-500">
              I have memory of all your meetings — decisions, tasks, blockers, and more.
            </p>
          </div>
          <div className="grid w-full max-w-lg grid-cols-2 gap-2">
            {EXAMPLE_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                onClick={() => send(prompt)}
                className="rounded-lg border border-(--border) bg-(--surface) px-3 py-2.5 text-left text-xs text-slate-500 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600 dark:text-slate-400 dark:hover:border-blue-700 dark:hover:bg-blue-900/20 dark:hover:text-blue-400"
              >
                {prompt}
              </button>
            ))}
          </div>

          {noApiKey && (
            <div className="mt-2 w-full max-w-lg rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-400">
              <p className="font-medium">API key not configured</p>
              <p className="mt-1">
                Add <code className="rounded bg-(--surface-2) px-1 text-slate-600 dark:text-slate-300">GEMINI_API_KEY</code> to{' '}
                <code className="rounded bg-(--surface-2) px-1 text-slate-600 dark:text-slate-300">.env.local</code> to enable the AI assistant.
              </p>
            </div>
          )}
        </div>
      )}

      {messages.length > 0 && (
        <div className="flex-1 overflow-y-auto space-y-4 px-4 py-4">
          {messages.map((msg, i) => (
            <div key={i} className={`flex gap-3 fade-in ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'assistant' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/30">
                  <Bot className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                </div>
              )}
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm ${
                  msg.role === 'user'
                    ? 'rounded-tr-sm bg-blue-600 text-white'
                    : 'rounded-tl-sm border border-(--border) bg-(--surface) text-slate-700 dark:text-slate-300'
                }`}
              >
                {msg.content || (isLoading && i === messages.length - 1 ? (
                  <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                ) : '')}
              </div>
              {msg.role === 'user' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--surface-2)">
                  <User className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                </div>
              )}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      )}

      <div className="border-t border-(--border) bg-(--surface) p-4">
        <div className="flex items-end gap-2 rounded-xl border border-(--border) bg-(--surface-2) px-3 py-2 focus-within:border-blue-400">
          <textarea
            rows={1}
            className="flex-1 resize-none bg-transparent text-sm text-slate-800 placeholder-slate-400 focus:outline-none dark:text-slate-200 dark:placeholder-slate-500"
            placeholder="Ask about decisions, tasks, blockers…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button
            onClick={() => send(input)}
            disabled={!input.trim() || isLoading}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
          >
            {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          </button>
        </div>
        <p className="mt-2 text-center text-xs text-slate-400 dark:text-slate-500">Enter to send · Shift+Enter for new line</p>
      </div>
    </div>
  );
}
