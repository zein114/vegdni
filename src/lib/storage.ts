import type { Project, Meeting, Task } from './types';

const PROJECTS_KEY = 'vegedni_projects';
const meetingsKey = (pid: string) => `vegedni_meetings_${pid}`;

function read<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(value));
}

export function getProjects(): Project[] {
  return read<Project[]>(PROJECTS_KEY, []);
}

export function getProject(id: string): Project | null {
  return getProjects().find((p) => p.id === id) ?? null;
}

export function saveProject(project: Project): void {
  const projects = getProjects();
  const idx = projects.findIndex((p) => p.id === project.id);
  if (idx >= 0) projects[idx] = project;
  else projects.push(project);
  write(PROJECTS_KEY, projects);
}

export function deleteProject(id: string): void {
  const projects = getProjects().filter((p) => p.id !== id);
  write(PROJECTS_KEY, projects);
  localStorage.removeItem(meetingsKey(id));
}

export function getMeetings(projectId: string): Meeting[] {
  return read<Meeting[]>(meetingsKey(projectId), []);
}

export function saveMeeting(meeting: Meeting): void {
  const meetings = getMeetings(meeting.projectId);
  const idx = meetings.findIndex((m) => m.id === meeting.id);
  if (idx >= 0) meetings[idx] = meeting;
  else meetings.push(meeting);
  write(meetingsKey(meeting.projectId), meetings);

  const project = getProject(meeting.projectId);
  if (project) {
    project.meetingCount = meetings.length;
    saveProject(project);
  }
}

export function updateTaskStatus(
  projectId: string,
  meetingId: string,
  taskId: string,
  status: Task['status']
): void {
  const meetings = getMeetings(projectId);
  const meeting = meetings.find((m) => m.id === meetingId);
  if (!meeting) return;
  const task = meeting.tasks.find((t) => t.id === taskId);
  if (!task) return;
  task.status = status;
  saveMeeting(meeting);
}

export function getAllTasks(projectId: string): Task[] {
  return getMeetings(projectId).flatMap((m) => m.tasks);
}

export function getProjectMemory(projectId: string) {
  const meetings = getMeetings(projectId);
  const technologies = [...new Set(meetings.flatMap((m) => m.technologies))];
  const decisions = meetings.flatMap((m) => m.decisions);
  const openBlockers = meetings
    .flatMap((m) => m.blockers)
    .filter(Boolean)
    .slice(-10);
  const completedTasks = getAllTasks(projectId).filter((t) => t.status === 'done');
  const pendingTasks = getAllTasks(projectId).filter((t) => t.status !== 'done');
  return { technologies, decisions, openBlockers, completedTasks, pendingTasks, meetings };
}
