/**
 * Database layer — maps Supabase schema (snake_case) to UI types (camelCase).
 *
 * Schema:
 *  projects       (id, name, description, created_at)
 *  meetings       (id, project_id, title, date, audio_url, transcript, summary, status, created_at)
 *  decisions      (id, meeting_id, decision_text, created_at)
 *  tasks          (id, meeting_id, assignee, description, deadline, status, created_at)
 *  project_memory (id, project_id, meeting_id, content_chunk, embedding, created_at)
 *
 * Extra meeting fields (keyPoints, technologies, blockers, speakers, language) are stored
 * as a JSON content_chunk in project_memory and reassembled on load.
 */

import { supabase } from './supabase';
import type { Project, Meeting, Task, Decision, ProcessedMeeting } from './types';

// ── helpers ──────────────────────────────────────────────────────────────────

interface MemoryChunk {
  type: 'meeting_context';
  meetingId: string;
  keyPoints: string[];
  technologies: string[];
  blockers: string[];
  speakers: string[];
  language: string;
}

function parseChunk(raw: string): MemoryChunk | null {
  try {
    const parsed = JSON.parse(raw) as MemoryChunk;
    if (parsed.type === 'meeting_context') return parsed;
    return null;
  } catch {
    return null;
  }
}

// ── PROJECTS ─────────────────────────────────────────────────────────────────

export async function getProjects(): Promise<Project[]> {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id as string,
    name: r.name as string,
    description: (r.description as string) ?? '',
    preferredLanguage: 'auto' as const,
    createdAt: r.created_at as string,
    meetingCount: 0, // populated lazily
  }));
}

export async function getProject(id: string): Promise<Project | null> {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) return null;
  return {
    id: data.id as string,
    name: data.name as string,
    description: (data.description as string) ?? '',
    preferredLanguage: 'auto' as const,
    createdAt: data.created_at as string,
    meetingCount: 0,
  };
}

export async function createProject(
  name: string,
  description: string
): Promise<Project> {
  const { data, error } = await supabase
    .from('projects')
    .insert({ name, description })
    .select()
    .single();

  if (error) throw error;
  return {
    id: data.id as string,
    name: data.name as string,
    description: (data.description as string) ?? '',
    preferredLanguage: 'auto' as const,
    createdAt: data.created_at as string,
    meetingCount: 0,
  };
}

// ── MEETINGS ─────────────────────────────────────────────────────────────────

export async function getMeetingsFull(projectId: string): Promise<Meeting[]> {
  // 1. Load meetings
  const { data: meetingRows, error: me } = await supabase
    .from('meetings')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: true });

  if (me) throw me;
  if (!meetingRows?.length) return [];

  const meetingIds = meetingRows.map((m) => m.id as string);

  // 2. Load decisions, tasks, memory chunks in parallel
  const [{ data: decRows }, { data: taskRows }, { data: memRows }] =
    await Promise.all([
      supabase.from('decisions').select('*').in('meeting_id', meetingIds),
      supabase.from('tasks').select('*').in('meeting_id', meetingIds),
      supabase
        .from('project_memory')
        .select('*')
        .eq('project_id', projectId)
        .in('meeting_id', meetingIds),
    ]);

  // 3. Index by meeting_id
  const decByMeeting: Record<string, Decision[]> = {};
  for (const d of decRows ?? []) {
    const mid = d.meeting_id as string;
    if (!decByMeeting[mid]) decByMeeting[mid] = [];
    decByMeeting[mid].push({
      id: d.id as string,
      meetingId: mid,
      projectId,
      description: (d.decision_text as string) ?? '',
      rationale: '',
    });
  }

  const taskByMeeting: Record<string, Task[]> = {};
  for (const t of taskRows ?? []) {
    const mid = t.meeting_id as string;
    if (!taskByMeeting[mid]) taskByMeeting[mid] = [];
    taskByMeeting[mid].push({
      id: t.id as string,
      meetingId: mid,
      projectId,
      description: (t.description as string) ?? '',
      assignee: (t.assignee as string) ?? '',
      deadline: (t.deadline as string) ?? '',
      status: (t.status as Task['status']) ?? 'todo',
    });
  }

  const chunkByMeeting: Record<string, MemoryChunk> = {};
  for (const row of memRows ?? []) {
    const chunk = parseChunk(row.content_chunk as string);
    if (chunk) chunkByMeeting[chunk.meetingId] = chunk;
  }

  // 4. Assemble
  return meetingRows.map((m) => {
    const mid = m.id as string;
    const chunk = chunkByMeeting[mid];
    return {
      id: mid,
      projectId,
      title: m.title as string,
      date: (m.date as string) ?? m.created_at,
      transcript: (m.transcript as string) ?? '',
      summary: (m.summary as string) ?? '',
      language: chunk?.language ?? 'en',
      keyPoints: chunk?.keyPoints ?? [],
      decisions: decByMeeting[mid] ?? [],
      tasks: taskByMeeting[mid] ?? [],
      blockers: chunk?.blockers ?? [],
      technologies: chunk?.technologies ?? [],
      speakers: chunk?.speakers ?? [],
      createdAt: m.created_at as string,
    };
  });
}

export async function saveMeeting(
  projectId: string,
  title: string,
  transcript: string,
  result: ProcessedMeeting,
  audioUrl?: string
): Promise<Meeting> {
  const now = new Date().toISOString();

  // 1. Insert meeting
  const { data: mRow, error: me } = await supabase
    .from('meetings')
    .insert({
      project_id: projectId,
      title,
      date: now,
      transcript,
      summary: result.summary,
      status: 'completed',
      ...(audioUrl ? { audio_url: audioUrl } : {}),
    })
    .select()
    .single();

  if (me) throw me;
  const meetingId = mRow.id as string;

  // 2. Insert decisions
  if (result.decisions.length > 0) {
    await supabase.from('decisions').insert(
      result.decisions.map((d) => ({
        meeting_id: meetingId,
        decision_text: d.description,
      }))
    );
  }

  // 3. Insert tasks
  if (result.tasks.length > 0) {
    await supabase.from('tasks').insert(
      result.tasks.map((t) => ({
        meeting_id: meetingId,
        description: t.description,
        assignee: t.assignee || null,
        deadline: t.deadline || null,
        status: 'todo',
      }))
    );
  }

  // 4. Insert context chunk (keyPoints, technologies, blockers, speakers, language)
  const chunk: MemoryChunk = {
    type: 'meeting_context',
    meetingId,
    keyPoints: result.keyPoints,
    technologies: result.technologies,
    blockers: result.blockers,
    speakers: result.speakers,
    language: result.language,
  };

  await supabase.from('project_memory').insert({
    project_id: projectId,
    meeting_id: meetingId,
    content_chunk: JSON.stringify(chunk),
    embedding: null,
  });

  // 5. Return assembled Meeting
  const meetings = await getMeetingsFull(projectId);
  return meetings.find((m) => m.id === meetingId)!;
}

// ── TASKS ─────────────────────────────────────────────────────────────────────

export async function getAllTasksForProject(projectId: string): Promise<Task[]> {
  // tasks have no project_id column — join via meetings
  const { data, error } = await supabase
    .from('tasks')
    .select('*, meetings!inner(project_id)')
    .eq('meetings.project_id', projectId);

  if (error) throw error;
  return (data ?? []).map((t) => ({
    id: t.id as string,
    meetingId: t.meeting_id as string,
    projectId,
    description: (t.description as string) ?? '',
    assignee: (t.assignee as string) ?? '',
    deadline: (t.deadline as string) ?? '',
    status: (t.status as Task['status']) ?? 'todo',
  }));
}

export async function updateTaskStatus(
  taskId: string,
  status: Task['status']
): Promise<void> {
  const { error } = await supabase
    .from('tasks')
    .update({ status })
    .eq('id', taskId);
  if (error) throw error;
}

// ── PROJECT MEMORY (chat context) ─────────────────────────────────────────────

export async function buildProjectContextText(projectId: string): Promise<string> {
  const meetings = await getMeetingsFull(projectId);
  if (!meetings.length) return 'No meetings recorded yet.';

  const technologies = [...new Set(meetings.flatMap((m) => m.technologies))];
  const decisions = meetings.flatMap((m) =>
    m.decisions.map(
      (d) => `- [${m.title}] ${d.description}`
    )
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
  const summaries = meetings.map(
    (m) => `## ${m.title}\n${m.summary}`
  );

  return [
    `MEETINGS: ${meetings.length}`,
    technologies.length > 0
      ? `\nTECH STACK:\n${technologies.map((t) => `- ${t}`).join('\n')}`
      : '',
    decisions.length > 0 ? `\nDECISIONS:\n${decisions.join('\n')}` : '',
    tasks.length > 0 ? `\nTASKS:\n${tasks.join('\n')}` : '',
    blockers.length > 0 ? `\nBLOCKERS:\n${blockers.join('\n')}` : '',
    `\nMEETING SUMMARIES:\n${summaries.join('\n\n')}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function getProjectMemorySummary(meetings: Meeting[]) {
  const technologies = [...new Set(meetings.flatMap((m) => m.technologies))];
  const decisions = meetings.flatMap((m) => m.decisions);
  const openBlockers = meetings.flatMap((m) => m.blockers).filter(Boolean);
  const completedTasks = meetings.flatMap((m) =>
    m.tasks.filter((t) => t.status === 'done')
  );
  const pendingTasks = meetings.flatMap((m) =>
    m.tasks.filter((t) => t.status !== 'done')
  );
  return { technologies, decisions, openBlockers, completedTasks, pendingTasks };
}
