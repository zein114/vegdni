'use client';

import { useState } from 'react';
import type { Task } from '@/lib/types';
import { CheckCircle2, Circle, Clock, User, Calendar } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const STATUS_CONFIG = {
  todo: { label: 'To Do', icon: Circle, color: 'text-zinc-400', bg: 'bg-zinc-800 border-zinc-700' },
  'in-progress': { label: 'In Progress', icon: Clock, color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/30' },
  done: { label: 'Done', icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30' },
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
      <div className="flex items-center gap-2 flex-wrap">
        {(['all', 'todo', 'in-progress', 'done'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === s
                ? 'bg-violet-600 text-white'
                : 'border border-zinc-700 text-zinc-400 hover:border-zinc-600 hover:text-zinc-300'
            }`}
          >
            {s === 'all' ? 'All' : STATUS_CONFIG[s].label}
            <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-xs ${filter === s ? 'bg-violet-500/50' : 'bg-zinc-800'}`}>
              {counts[s]}
            </span>
          </button>
        ))}

        {assignees.length > 0 && (
          <div className="ml-auto flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-zinc-500" />
            <span className="text-xs text-zinc-500">{assignees.join(', ')}</span>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center text-zinc-500 text-sm">No tasks found</div>
      ) : (
        <div className="space-y-2">
          {filtered.map((task) => {
            const cfg = STATUS_CONFIG[task.status];
            const Icon = cfg.icon;
            const nextStatus: Record<Task['status'], Task['status']> = {
              todo: 'in-progress',
              'in-progress': 'done',
              done: 'todo',
            };

            return (
              <div
                key={task.id}
                className={`flex items-start gap-3 rounded-lg border p-4 transition-all ${cfg.bg}`}
              >
                <button
                  onClick={() => onStatusChange(task.meetingId, task.id, nextStatus[task.status])}
                  className={`mt-0.5 shrink-0 transition-transform hover:scale-110 ${cfg.color}`}
                  title="Click to change status"
                >
                  <Icon className="h-5 w-5" />
                </button>

                <div className="flex-1 min-w-0">
                  <p className={`text-sm ${task.status === 'done' ? 'line-through text-zinc-500' : 'text-zinc-100'}`}>
                    {task.description}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-zinc-500">
                    {task.assignee && (
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {task.assignee}
                      </span>
                    )}
                    {task.deadline && (() => {
                      const d = new Date(task.deadline);
                      return isNaN(d.getTime()) ? (
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {task.deadline}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDistanceToNow(d, { addSuffix: true })}
                        </span>
                      );
                    })()}
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${cfg.color} bg-black/20`}>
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
