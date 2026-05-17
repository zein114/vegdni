'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft, Upload, Brain, CheckSquare, MessageSquare,
  LayoutDashboard, Mic2, ChevronDown, ChevronUp, Calendar,
  Users, Lightbulb, AlertTriangle, Loader2, AlertCircle,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

import type { Project, Meeting, Task, ProcessedMeeting } from '@/lib/types';
import {
  getProject, getMeetingsFull, saveMeeting as dbSaveMeeting,
  getAllTasksForProject, updateTaskStatus as dbUpdateTaskStatus,
  buildProjectContextText, getProjectMemorySummary,
} from '@/lib/db';

import UploadModal from '@/components/UploadModal';
import ChatInterface from '@/components/ChatInterface';
import TaskBoard from '@/components/TaskBoard';
import MemoryView from '@/components/MemoryView';

type Tab = 'overview' | 'meetings' | 'tasks' | 'memory' | 'chat';

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'meetings', label: 'Meetings', icon: Mic2 },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'memory', label: 'Memory', icon: Brain },
  { id: 'chat', label: 'Ask AI', icon: MessageSquare },
];

function buildMemoryText(meetings: Meeting[]): string {
  if (!meetings.length) return 'No meetings recorded yet.';
  const technologies = [...new Set(meetings.flatMap((m) => m.technologies))];
  const decisions = meetings.flatMap((m) =>
    m.decisions.map((d) => `- [${m.title}] ${d.description}`)
  );
  const tasks = meetings.flatMap((m) =>
    m.tasks.map(
      (t) =>
        `- ${t.status === 'done' ? '[DONE]' : '[PENDING]'} ${t.description}${
          t.assignee ? ` — ${t.assignee}` : ''
        }`
    )
  );
  const blockers = meetings.flatMap((m) => m.blockers.map((b) => `- ${b}`));
  const summaries = meetings.map((m) => `## ${m.title}\n${m.summary}`);
  return [
    `MEETINGS: ${meetings.length}`,
    technologies.length > 0 ? `\nTECH STACK:\n${technologies.map((t) => `- ${t}`).join('\n')}` : '',
    decisions.length > 0 ? `\nDECISIONS:\n${decisions.join('\n')}` : '',
    tasks.length > 0 ? `\nTASKS:\n${tasks.join('\n')}` : '',
    blockers.length > 0 ? `\nBLOCKERS:\n${blockers.join('\n')}` : '',
    `\nSUMMARIES:\n${summaries.join('\n\n')}`,
  ].filter(Boolean).join('\n');
}

function MeetingCard({ meeting, expanded, onToggle }: {
  meeting: Meeting; expanded: boolean; onToggle: () => void;
}) {
  const doneTasks = meeting.tasks.filter((t) => t.status === 'done').length;

  return (
    <div className="overflow-hidden rounded-xl border border-(--border) bg-(--surface) transition-colors hover:border-blue-200 dark:hover:border-blue-700">
      <button className="w-full p-5 text-left" onClick={onToggle}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-slate-800 dark:text-slate-200">{meeting.title}</h3>
            <p className="mt-1 flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500">
              <Calendar className="h-3 w-3" />
              {formatDistanceToNow(new Date(meeting.date), { addSuffix: true })}
              {meeting.speakers.length > 0 && (
                <>
                  <span>·</span>
                  <Users className="h-3 w-3" />
                  {meeting.speakers.join(', ')}
                </>
              )}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {meeting.tasks.length > 0 && (
              <span className="text-xs text-slate-400 dark:text-slate-500">
                {doneTasks}/{meeting.tasks.length} tasks
              </span>
            )}
            {expanded
              ? <ChevronUp className="h-4 w-4 text-slate-400" />
              : <ChevronDown className="h-4 w-4 text-slate-400" />}
          </div>
        </div>
        <p className="mt-2 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{meeting.summary}</p>
      </button>

      {expanded && (
        <div className="space-y-5 border-t border-(--border) px-5 pb-5 pt-4 fade-in">
          {meeting.keyPoints.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">Key Points</p>
              <ul className="space-y-1.5">
                {meeting.keyPoints.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
                    <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    {pt}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {meeting.decisions.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">Decisions</p>
              <ul className="space-y-1.5">
                {meeting.decisions.map((d) => (
                  <li key={d.id} className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-400">
                    {d.description}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {meeting.tasks.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">Action Items</p>
              <ul className="space-y-1.5">
                {meeting.tasks.map((t) => (
                  <li key={t.id} className="flex items-start gap-2 text-sm">
                    <span className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border ${
                      t.status === 'done' ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300 dark:border-slate-600'
                    }`} />
                    <span className={t.status === 'done' ? 'text-slate-400 line-through' : 'text-slate-700 dark:text-slate-300'}>
                      {t.assignee && <span className="font-medium text-slate-900 dark:text-slate-100">{t.assignee} → </span>}
                      {t.description}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {meeting.blockers.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">Blockers</p>
              {meeting.blockers.map((b, i) => (
                <div key={i} className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-400">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {b}
                </div>
              ))}
            </div>
          )}

          {meeting.technologies.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">Technologies</p>
              <div className="flex flex-wrap gap-1.5">
                {meeting.technologies.map((tech) => (
                  <span key={tech} className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs text-blue-700 dark:border-blue-800 dark:bg-blue-900/20 dark:text-blue-400">
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ProjectPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [project, setProject] = useState<Project | null>(null);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [projectMemory, setProjectMemory] = useState('');
  const [tab, setTab] = useState<Tab>('overview');
  const [showUpload, setShowUpload] = useState(false);
  const [expandedMeeting, setExpandedMeeting] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  const reload = useCallback(async () => {
    try {
      const [p, ms, ts, mem] = await Promise.all([
        getProject(id), getMeetingsFull(id), getAllTasksForProject(id), buildProjectContextText(id),
      ]);
      if (!p) { router.push('/projects'); return; }
      setProject(p); setMeetings(ms); setAllTasks(ts); setProjectMemory(mem);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load project');
    }
  }, [id, router]);

  useEffect(() => { reload().finally(() => setLoading(false)); }, [reload]);

  const handleSaveMeeting = useCallback(
    async (title: string, transcript: string, result: ProcessedMeeting, audioUrl?: string) => {
      setSaving(true);
      try {
        const newMeeting = await dbSaveMeeting(id, title, transcript, result, audioUrl);
        await reload();
        setShowUpload(false);
        setExpandedMeeting(newMeeting.id);
        setTab('meetings');
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Failed to save meeting');
      } finally {
        setSaving(false);
      }
    },
    [id, reload]
  );

  const handleStatusChange = useCallback(
    async (_meetingId: string, taskId: string, status: Task['status']) => {
      await dbUpdateTaskStatus(taskId, status);
      setMeetings((prev) => prev.map((m) => ({ ...m, tasks: m.tasks.map((t) => t.id === taskId ? { ...t, status } : t) })));
      setAllTasks((prev) => prev.map((t) => t.id === taskId ? { ...t, status } : t));
    },
    []
  );

  const memory = getProjectMemorySummary(meetings);
  const pendingTasks = allTasks.filter((t) => t.status !== 'done');
  const doneTasks = allTasks.filter((t) => t.status === 'done');

  // Skeleton mirrors exact loaded structure:
  // White header (border-b) with py-6 content + tabs row, then content area
  if (loading) {
    return (
      <div className="flex flex-1 flex-col">
        {/* Header skeleton — matches border-b bg-white header */}
        <div className="border-b border-(--border) bg-(--surface)">
          <div className="mx-auto max-w-5xl px-4 py-6">
            <div className="mb-4 h-5 w-20 skeleton rounded" />
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="h-8 w-64 skeleton rounded-lg" />
                <div className="mt-1 h-5 w-48 skeleton rounded" />
                <div className="mt-3 flex gap-3">
                  <div className="h-5 w-16 skeleton rounded" />
                  <div className="h-5 w-14 skeleton rounded" />
                  <div className="h-5 w-20 skeleton rounded" />
                </div>
              </div>
              <div className="h-9 w-36 skeleton rounded-lg" />
            </div>
          </div>
          {/* Tabs skeleton — each tab is py-3 text-sm = 44px */}
          <div className="mx-auto max-w-5xl px-4">
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-11 w-24 skeleton rounded-t" />
              ))}
            </div>
          </div>
        </div>
        {/* Content skeleton — stat cards + two-column overview */}
        <div className="mx-auto w-full max-w-5xl px-4 py-8">
          {/* Stat cards: p-4(16) + h-9(36) + mt-1+h-4(20) + p-4(16) = 88px */}
          <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="rounded-xl border border-(--border) bg-(--surface) p-4 text-center">
                <div className="mx-auto h-9 w-12 skeleton rounded" />
                <div className="mx-auto mt-1 h-4 w-16 skeleton rounded" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {[1, 2].map((i) => (
              <div key={i}>
                <div className="mb-3 h-5 w-32 skeleton rounded" />
                <div className="space-y-2">
                  {[1, 2, 3].map((j) => (
                    <div key={j} className="h-16 skeleton rounded-lg" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center">
        <AlertCircle className="mx-auto mb-4 h-10 w-10 text-red-400" />
        <p className="font-medium text-red-600 dark:text-red-400">{loadError}</p>
        <Link href="/projects" className="mt-4 inline-block text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400">
          ← Back to projects
        </Link>
      </div>
    );
  }

  if (!project) return null;

  const projectContext = `Project: ${project.name}\n${project.description}\n${buildMemoryText(meetings)}`;

  return (
    <>
      {showUpload && (
        <UploadModal projectId={id} projectContext={projectContext} onSave={handleSaveMeeting} onClose={() => setShowUpload(false)} />
      )}

      {saving && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm fade-in">
          <div className="flex items-center gap-3 rounded-xl border border-(--border) bg-(--surface) px-6 py-4">
            <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Saving to Supabase…</span>
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col fade-in">
        {/* Header */}
        <div className="border-b border-(--border) bg-(--surface)">
          <div className="mx-auto max-w-5xl px-4 py-6">
            <Link href="/projects" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-slate-700 dark:hover:text-slate-200">
              <ArrowLeft className="h-3.5 w-3.5" />
              Projects
            </Link>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{project.name}</h1>
                {project.description && (
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{project.description}</p>
                )}
                <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-400 dark:text-slate-500">
                  <span>{meetings.length} meeting{meetings.length !== 1 ? 's' : ''}</span>
                  <span>{allTasks.length} tasks</span>
                  <span>{memory.decisions.length} decisions</span>
                  {memory.technologies.length > 0 && <span>{memory.technologies.slice(0, 3).join(', ')}</span>}
                </div>
              </div>
              <button
                onClick={() => setShowUpload(true)}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Upload className="h-4 w-4" />
                Upload Meeting
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="mx-auto max-w-5xl px-4">
            <div className="flex gap-1 overflow-x-auto">
              {TABS.map((t) => {
                const Icon = t.icon;
                const isActive = tab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`flex shrink-0 items-center gap-1.5 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                      isActive
                        ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                        : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {t.label}
                    {t.id === 'tasks' && pendingTasks.length > 0 && (
                      <span className="ml-1 rounded-full bg-blue-100 px-1.5 py-0.5 text-xs text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
                        {pendingTasks.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Tab content */}
        <div className={`flex-1 ${tab === 'chat' ? 'flex flex-col' : ''}`}>

          {tab === 'overview' && (
            <div className="mx-auto w-full max-w-5xl px-4 py-8 fade-in">
              <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { label: 'Meetings', value: meetings.length, color: 'text-blue-600 dark:text-blue-400' },
                  { label: 'Total Tasks', value: allTasks.length, color: 'text-indigo-600 dark:text-indigo-400' },
                  { label: 'Completed', value: doneTasks.length, color: 'text-emerald-600 dark:text-emerald-400' },
                  { label: 'Decisions', value: memory.decisions.length, color: 'text-amber-600 dark:text-amber-400' },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl border border-(--border) bg-(--surface) p-4 text-center">
                    <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
                    <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{s.label}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div>
                  <h2 className="mb-3 text-sm font-medium text-slate-500 dark:text-slate-400">Recent Meetings</h2>
                  {meetings.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-(--border) p-8 text-center text-sm text-slate-400">
                      No meetings yet.{' '}
                      <button onClick={() => setShowUpload(true)} className="text-blue-600 hover:text-blue-700 dark:text-blue-400">
                        Upload your first one.
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {[...meetings].reverse().slice(0, 3).map((m) => (
                        <button
                          key={m.id}
                          onClick={() => { setTab('meetings'); setExpandedMeeting(m.id); }}
                          className="w-full rounded-lg border border-(--border) bg-(--surface) p-3 text-left transition-colors hover:border-blue-200 dark:hover:border-blue-700"
                        >
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{m.title}</p>
                          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                            {formatDistanceToNow(new Date(m.date), { addSuffix: true })} ·{' '}
                            {m.tasks.length} tasks · {m.decisions.length} decisions
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h2 className="mb-3 text-sm font-medium text-slate-500 dark:text-slate-400">Pending Tasks</h2>
                  {pendingTasks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-(--border) p-8 text-center text-sm text-slate-400">
                      All caught up! No pending tasks.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {pendingTasks.slice(0, 5).map((t) => (
                        <div key={t.id} className="flex items-start gap-2.5 rounded-lg border border-(--border) bg-(--surface) p-3">
                          <div className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${t.status === 'in-progress' ? 'bg-amber-400' : 'bg-slate-300 dark:bg-slate-600'}`} />
                          <div className="min-w-0">
                            <p className="truncate text-sm text-slate-600 dark:text-slate-300">{t.description}</p>
                            {t.assignee && <p className="text-xs text-slate-400 dark:text-slate-500">{t.assignee}</p>}
                          </div>
                        </div>
                      ))}
                      {pendingTasks.length > 5 && (
                        <button onClick={() => setTab('tasks')} className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400">
                          + {pendingTasks.length - 5} more tasks
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {memory.technologies.length > 0 && (
                  <div>
                    <h2 className="mb-3 text-sm font-medium text-slate-500 dark:text-slate-400">Technology Stack</h2>
                    <div className="flex flex-wrap gap-2">
                      {memory.technologies.map((tech) => (
                        <span key={tech} className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-sm text-blue-700 dark:border-blue-800 dark:bg-blue-900/20 dark:text-blue-400">
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h2 className="mb-3 text-sm font-medium text-slate-500 dark:text-slate-400">Ask Your Project</h2>
                  <div className="space-y-2">
                    {['Why did we choose this stack?', 'What tasks are still incomplete?', 'What was the last blocker?'].map((q) => (
                      <button
                        key={q}
                        onClick={() => setTab('chat')}
                        className="w-full rounded-lg border border-(--border) bg-(--surface) px-3 py-2.5 text-left text-sm text-slate-500 transition-colors hover:border-blue-200 hover:text-blue-600 dark:text-slate-400 dark:hover:border-blue-700 dark:hover:text-blue-400"
                      >
                        <MessageSquare className="mr-2 inline h-3.5 w-3.5" />
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'meetings' && (
            <div className="mx-auto w-full max-w-5xl px-4 py-8 fade-in">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  {meetings.length} meeting{meetings.length !== 1 ? 's' : ''}
                </h2>
                <button
                  onClick={() => setShowUpload(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-(--border) px-3 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:border-blue-200 hover:text-blue-600 dark:text-slate-400 dark:hover:border-blue-700 dark:hover:text-blue-400"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Add Meeting
                </button>
              </div>

              {meetings.length === 0 ? (
                <div className="flex flex-col items-center gap-4 py-24 text-center">
                  <Mic2 className="h-10 w-10 text-slate-300 dark:text-slate-600" />
                  <div>
                    <p className="font-medium text-slate-600 dark:text-slate-300">No meetings yet</p>
                    <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">Upload audio recordings or paste transcripts to get started.</p>
                  </div>
                  <button onClick={() => setShowUpload(true)} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700">
                    <Upload className="h-4 w-4" />
                    Upload First Meeting
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {[...meetings].reverse().map((m) => (
                    <MeetingCard
                      key={m.id}
                      meeting={m}
                      expanded={expandedMeeting === m.id}
                      onToggle={() => setExpandedMeeting(expandedMeeting === m.id ? null : m.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'tasks' && (
            <div className="mx-auto w-full max-w-5xl px-4 py-8 fade-in">
              <TaskBoard tasks={allTasks} onStatusChange={handleStatusChange} />
            </div>
          )}

          {tab === 'memory' && (
            <div className="mx-auto w-full max-w-5xl px-4 py-8 fade-in">
              <MemoryView technologies={memory.technologies} decisions={memory.decisions} blockers={memory.openBlockers} meetings={meetings} />
            </div>
          )}

          {tab === 'chat' && (
            <div className="flex flex-1 flex-col fade-in">
              <ChatInterface projectMemory={projectMemory} />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
