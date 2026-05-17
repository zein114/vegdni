'use client';

import type { Decision, Meeting } from '@/lib/types';
import { Cpu, GitBranch, AlertTriangle, CheckCircle2, Lightbulb, Clock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface Props {
  technologies: string[];
  decisions: Decision[];
  blockers: string[];
  meetings: Meeting[];
}

export default function MemoryView({ technologies, decisions, blockers, meetings }: Props) {
  return (
    <div className="space-y-6">
      {technologies.length > 0 && (
        <section>
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-zinc-400">
            <Cpu className="h-4 w-4 text-violet-400" />
            <span>Tech Stack</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {technologies.map((tech) => (
              <span
                key={tech}
                className="rounded-full border border-violet-600/30 bg-violet-600/10 px-3 py-1 text-sm font-medium text-violet-300"
              >
                {tech}
              </span>
            ))}
          </div>
        </section>
      )}

      {decisions.length > 0 && (
        <section>
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-zinc-400">
            <GitBranch className="h-4 w-4 text-emerald-400" />
            <span>Key Decisions ({decisions.length})</span>
          </div>
          <div className="space-y-2">
            {decisions.map((d) => {
              const meeting = meetings.find((m) => m.id === d.meetingId);
              return (
                <div key={d.id} className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-zinc-100">{d.description}</p>
                      {d.rationale && (
                        <p className="mt-1 text-xs text-zinc-500 flex items-center gap-1">
                          <Lightbulb className="h-3 w-3" />
                          {d.rationale}
                        </p>
                      )}
                      {meeting && (
                        <p className="mt-1.5 text-xs text-zinc-600">
                          From &quot;{meeting.title}&quot; ·{' '}
                          {formatDistanceToNow(new Date(meeting.date), { addSuffix: true })}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {blockers.length > 0 && (
        <section>
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-zinc-400">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            <span>Blockers History</span>
          </div>
          <div className="space-y-2">
            {blockers.map((blocker, i) => (
              <div key={i} className="flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <p className="text-sm text-amber-200/80">{blocker}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {meetings.length > 0 && (
        <section>
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-zinc-400">
            <Clock className="h-4 w-4 text-blue-400" />
            <span>Meeting Timeline</span>
          </div>
          <div className="relative space-y-0 pl-6">
            <div className="absolute left-2 top-2 bottom-2 w-px bg-zinc-800" />
            {[...meetings].reverse().map((m, i) => (
              <div key={m.id} className="relative pb-6 last:pb-0">
                <div className="absolute -left-4 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-zinc-900 bg-violet-500" />
                <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-zinc-200">{m.title}</p>
                    <span className="text-xs text-zinc-600">
                      {formatDistanceToNow(new Date(m.date), { addSuffix: true })}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500 line-clamp-2">{m.summary}</p>
                  <div className="mt-2 flex gap-3 text-xs text-zinc-600">
                    <span>{m.tasks.length} tasks</span>
                    <span>{m.decisions.length} decisions</span>
                    {m.speakers.length > 0 && <span>{m.speakers.join(', ')}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {technologies.length === 0 && decisions.length === 0 && meetings.length === 0 && (
        <div className="py-16 text-center text-zinc-500">
          <Lightbulb className="mx-auto mb-3 h-8 w-8 opacity-40" />
          <p className="text-sm">Upload your first meeting to build project memory.</p>
        </div>
      )}
    </div>
  );
}
