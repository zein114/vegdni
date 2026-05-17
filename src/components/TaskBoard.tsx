'use client';

import { useState } from 'react';
import type { Task } from '@/lib/types';
import { CheckCircle2, Circle, Clock, User, Calendar } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const STATUS_CONFIG = {
  todo: {
    label: 'To Do', icon: Circle,
    color: 'text-slate-400 dark:text-slate-500',
    bg: 'bg-(--surface) border-(--border)',
    badge: 'border-(--border) bg-(--surface-2) text-slate-500 dark:text-slate-400',
  },
  'in-progress': {
    label: 'In Progress', icon: Clock,
    color: 'text-amber-500',
    bg: 'bg-amber-50 border-amber-200 dark:bg-amber-900/20 dark:border-amber-800',
    badge: 'border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-400',
  },
  done: {
    label: 'Done', icon: CheckCircle2,
    color: 'text-emerald-500',
    bg: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-800',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-400',
  },
} as const;

interface Props {
  tasks: Task[];
  onStatusChange: (meetingId: string, taskId: string, status: Task['status']) => void;
}

export default function TaskBoard({ tasks, onStatusChange }: Props) {
  const [filter, setFilter] = useState<Task['status'] | 'all'>('all');

  const filtered = filter === 'all' ? tasks : tasks.filter((t) => t.status === filter);

  const counts = {
    all: tasks.length,
    todo: tasks.filter((t) => t.status === 'todo').length,
    'in-progress': tasks.filter((t) => t.status === 'in-progress').length,
    done: tasks.filter((t) => t.status === 'done').length,
  };

  const assignees = [...new Set(tasks.map((t) => t.assignee).filter(Boolean))];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'todo', 'in-progress', 'done'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === s
                ? 'bg-blue-600 text-white'
                : 'border border-(--border) text-slate-500 hover:border-blue-200 hover:text-blue-600 dark:text-slate-400 dark:hover:border-blue-700 dark:hover:text-blue-400'
            }`}
          >
            {s === 'all' ? 'All' : STATUS_CONFIG[s].label}
            <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-xs ${
              filter === s ? 'bg-blue-500/40' : 'bg-(--surface-2)'
            }`}>
              {counts[s]}
            </span>
          </button>
        ))}

        {assignees.length > 0 && (
          <div className="ml-auto flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-xs text-slate-400 dark:text-slate-500">{assignees.join(', ')}</span>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-400 dark:text-slate-500">No tasks found</div>
      ) : (
        <div className="space-y-2">
          {filtered.map((task) => {
            const cfg = STATUS_CONFIG[task.status];
            const Icon = cfg.icon;
            const nextStatus: Record<Task['status'], Task['status']> = {
              todo: 'in-progress', 'in-progress': 'done', done: 'todo',
            };

            return (
              <div key={task.id} className={`flex items-start gap-3 rounded-lg border p-4 transition-colors ${cfg.bg}`}>
                <button
                  onClick={() => onStatusChange(task.meetingId, task.id, nextStatus[task.status])}
                  className={`mt-0.5 shrink-0 transition-colors ${cfg.color}`}
                  title="Click to change status"
                >
                  <Icon className="h-5 w-5" />
                </button>

                <div className="min-w-0 flex-1">
                  <p className={`text-sm ${task.status === 'done' ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-700 dark:text-slate-300'}`}>
                    {task.description}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-400 dark:text-slate-500">
                    {task.assignee && (
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {task.assignee}
                      </span>
                    )}
                    {task.deadline && (() => {
                      const d = new Date(task.deadline);
                      return isNaN(d.getTime()) ? (
                        <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{task.deadline}</span>
                      ) : (
                        <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{formatDistanceToNow(d, { addSuffix: true })}</span>
                      );
                    })()}
                    <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${cfg.badge}`}>
                      {cfg.label}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
