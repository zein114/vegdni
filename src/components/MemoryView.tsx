'use client';

import type { Decision, Meeting } from '@/lib/types';
import { GitBranch, AlertTriangle, CheckCircle2, Lightbulb, Clock } from 'lucide-react';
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

      {decisions.length > 0 && (
        <section>
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
            <GitBranch className="h-4 w-4 text-emerald-500" />
            <span>Key Decisions ({decisions.length})</span>
          </div>
          <div className="space-y-2">
            {decisions.map((d) => {
              const meeting = meetings.find((m) => m.id === d.meetingId);
              return (
                <div key={d.id} className="rounded-lg border border-(--border) bg-(--surface) p-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{d.description}</p>
                      {d.rationale && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500">
                          <Lightbulb className="h-3 w-3" />
                          {d.rationale}
                        </p>
                      )}
                      {meeting && (
                        <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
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
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <span>Blockers History</span>
          </div>
          <div className="space-y-2">
            {blockers.map((blocker, i) => (
              <div key={i} className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-900/20">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <p className="text-sm text-amber-700 dark:text-amber-400">{blocker}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {meetings.length > 0 && (
        <section>
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
            <Clock className="h-4 w-4 text-blue-500" />
            <span>Meeting Timeline</span>
          </div>
          <div className="relative space-y-0 pl-6">
            <div className="absolute bottom-2 left-2 top-2 w-px bg-(--border)" />
            {[...meetings].reverse().map((m) => (
              <div key={m.id} className="relative pb-6 last:pb-0">
                <div className="absolute -left-4 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-blue-500" />
                <div className="rounded-lg border border-(--border) bg-(--surface) p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{m.title}</p>
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      {formatDistanceToNow(new Date(m.date), { addSuffix: true })}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-400 dark:text-slate-500">{m.summary}</p>
                  <div className="mt-2 flex gap-3 text-xs text-slate-400 dark:text-slate-500">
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

      {decisions.length === 0 && meetings.length === 0 && (
        <div className="py-16 text-center text-slate-400 dark:text-slate-500">
          <Lightbulb className="mx-auto mb-3 h-8 w-8 opacity-40" />
          <p className="text-sm">Upload your first meeting to build project memory.</p>
        </div>
      )}
    </div>
  );
}
