export interface Project {
  id: string;
  name: string;
  description: string;
  preferredLanguage: 'en' | 'fr' | 'ar' | 'auto';
  createdAt: string;
  meetingCount: number;
}

export interface Task {
  id: string;
  meetingId: string;
  projectId: string;
  description: string;
  assignee: string;
  deadline: string;
  status: 'todo' | 'in-progress' | 'done';
}

export interface Decision {
  id: string;
  meetingId: string;
  projectId: string;
  description: string;
  rationale: string;
}

export interface Meeting {
  id: string;
  projectId: string;
  title: string;
  date: string;
  transcript: string;
  summary: string;
  language: string;
  keyPoints: string[];
  decisions: Decision[];
  tasks: Task[];
  blockers: string[];
  technologies: string[];
  speakers: string[];
  createdAt: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ProcessedMeeting {
  summary: string;
  language: string;
  keyPoints: string[];
  decisions: Array<{ description: string; rationale: string }>;
  tasks: Array<{ description: string; assignee: string; deadline: string }>;
  blockers: string[];
  technologies: string[];
  speakers: string[];
}
