import type { Project, Meeting } from './types';
import { saveProject, saveMeeting, getProject } from './storage';

const PROJECT_ID = 'demo-taskflow-2024';

const DEMO_PROJECT: Project = {
  id: PROJECT_ID,
  name: 'TaskFlow App',
  description:
    'A task management platform for SMBs. Building the MVP with AI-powered features.',
  preferredLanguage: 'en',
  createdAt: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString(),
  meetingCount: 3,
};

const id = (prefix: string, n: number) => `${prefix}-${PROJECT_ID}-${n}`;

const DEMO_MEETINGS: Meeting[] = [
  {
    id: 'meeting-1',
    projectId: PROJECT_ID,
    title: 'Kickoff Meeting',
    date: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    transcript:
      'Ahmed: Good morning everyone. Let\'s kick off the TaskFlow project. Sara, can you walk us through the design direction? Sara: Sure! I\'ve been thinking about a clean minimal UI. We should target SMBs who need something simpler than Jira. Carlos: For the stack, I recommend Next.js with App Router — it\'s production-ready. Ahmed: Agreed. What about the backend? Carlos: Supabase covers auth and database. We can add Stripe for payments later. Ahmed: Perfect. Let\'s assign first tasks. Carlos, set up the project. Sara, wireframes by next Monday. I\'ll handle the Supabase schema.',
    summary:
      'Team kicked off the TaskFlow MVP. Aligned on building a lightweight task manager for SMBs, targeting simplicity over complexity. Finalized the core tech stack and assigned first sprint tasks.',
    language: 'en',
    keyPoints: [
      'Target market: SMBs that need simpler alternatives to Jira',
      'Minimal, clean UI is the design direction',
      'Next.js + Supabase + Stripe selected as the core stack',
      'First sprint focused on project setup and initial wireframes',
    ],
    decisions: [
      {
        id: id('dec', 1),
        meetingId: 'meeting-1',
        projectId: PROJECT_ID,
        description: 'Use Next.js with App Router for the frontend',
        rationale: 'Production-ready, great DX, strong ecosystem',
      },
      {
        id: id('dec', 2),
        meetingId: 'meeting-1',
        projectId: PROJECT_ID,
        description: 'Use Supabase for authentication and database',
        rationale: 'Covers auth + Postgres out of the box, generous free tier',
      },
      {
        id: id('dec', 3),
        meetingId: 'meeting-1',
        projectId: PROJECT_ID,
        description: 'Integrate Stripe for payment processing',
        rationale: 'Most reliable payment provider for SaaS products',
      },
    ],
    tasks: [
      {
        id: id('task', 1),
        meetingId: 'meeting-1',
        projectId: PROJECT_ID,
        description: 'Set up Supabase schema (users, projects, tasks tables)',
        assignee: 'Ahmed',
        deadline: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'done',
      },
      {
        id: id('task', 2),
        meetingId: 'meeting-1',
        projectId: PROJECT_ID,
        description: 'Design initial wireframes in Figma',
        assignee: 'Sara',
        deadline: new Date(Date.now() - 9 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'done',
      },
      {
        id: id('task', 3),
        meetingId: 'meeting-1',
        projectId: PROJECT_ID,
        description: 'Initialize Next.js project and configure Tailwind',
        assignee: 'Carlos',
        deadline: new Date(Date.now() - 13 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'done',
      },
    ],
    blockers: [],
    technologies: ['Next.js', 'Supabase', 'Stripe', 'Tailwind CSS'],
    speakers: ['Ahmed', 'Sara', 'Carlos'],
    createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'meeting-2',
    projectId: PROJECT_ID,
    title: 'Week 1 Progress Review',
    date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    transcript:
      'Carlos: Project is set up, auth pages are done. Ahmed: Schema is deployed but I\'m hitting RLS policy issues — dev queries are getting blocked. Sara: Wireframes are ready but I want feedback. Miguel: I joined this week, happy to help with testing. Ahmed: Welcome Miguel! Sara, the wireframes look good but we need dark mode. Sara: Noted. Ahmed: About state management — I tried Zustand but the API feels heavy for our use case. Carlos: I\'ve been using Jotai lately, it\'s much simpler. Ahmed: Let\'s switch. Also for emails, SendGrid is expensive. Carlos: Resend is great and has a generous free tier. Ahmed: Perfect, switching to Resend. The RLS blocker is my main concern right now.',
    summary:
      'Week 1 review showed solid progress. Authentication and schema are done, wireframes approved pending dark mode revision. Switched state management from Zustand to Jotai and email provider from SendGrid to Resend. Supabase RLS policies are blocking development progress.',
    language: 'en',
    keyPoints: [
      'Auth pages and project setup completed by Carlos',
      'Supabase schema deployed, but RLS policies causing dev issues',
      'Wireframes delivered by Sara — dark mode revision needed',
      'Miguel joined the team, will focus on testing',
      'State management and email provider both switched to lighter alternatives',
    ],
    decisions: [
      {
        id: id('dec', 4),
        meetingId: 'meeting-2',
        projectId: PROJECT_ID,
        description: 'Switch state management from Zustand to Jotai',
        rationale: 'Simpler API, less boilerplate for our use case',
      },
      {
        id: id('dec', 5),
        meetingId: 'meeting-2',
        projectId: PROJECT_ID,
        description: 'Switch email provider from SendGrid to Resend',
        rationale: 'More cost-effective, generous free tier, better DX',
      },
      {
        id: id('dec', 6),
        meetingId: 'meeting-2',
        projectId: PROJECT_ID,
        description: 'Dark mode will be the default theme',
        rationale: 'User preference and modern design direction',
      },
    ],
    tasks: [
      {
        id: id('task', 4),
        meetingId: 'meeting-2',
        projectId: PROJECT_ID,
        description: 'Fix Supabase RLS policies for development environment',
        assignee: 'Ahmed',
        deadline: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'done',
      },
      {
        id: id('task', 5),
        meetingId: 'meeting-2',
        projectId: PROJECT_ID,
        description: 'Revise wireframes to include dark mode designs',
        assignee: 'Sara',
        deadline: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'done',
      },
      {
        id: id('task', 6),
        meetingId: 'meeting-2',
        projectId: PROJECT_ID,
        description: 'Implement complete authentication flow (login, register, reset)',
        assignee: 'Carlos',
        deadline: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'in-progress',
      },
    ],
    blockers: ['Supabase RLS policies blocking development environment queries'],
    technologies: ['Next.js', 'Supabase', 'Jotai', 'Resend', 'Figma'],
    speakers: ['Ahmed', 'Sara', 'Carlos', 'Miguel'],
    createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'meeting-3',
    projectId: PROJECT_ID,
    title: 'Design Review & Sprint 2 Planning',
    date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    transcript:
      'Ahmed: Great news — RLS is fixed! All policies are working correctly now. Sara: The dark mode designs are done and we got approval from the stakeholder. Carlos: Auth flow is 90% done, just finalizing password reset. Miguel: I\'ve been looking at component libraries. shadcn/ui looks like the best fit — it\'s headless, accessible, and works great with our dark mode. Sara: I agree, it matches my designs exactly. Ahmed: Let\'s go with it. Carlos: I\'ll also set up the CI/CD pipeline with GitHub Actions. Ahmed: Perfect. Sara, can you start implementing the design system in code? Sara: Already started! Ahmed: Miguel, focus on API unit tests. We need solid coverage before launch.',
    summary:
      'Sprint 2 planning session. RLS blocker resolved, design system finalized with shadcn/ui approval, and CI/CD pipeline planned. Team is ready for feature development with clear task assignments.',
    language: 'en',
    keyPoints: [
      'Supabase RLS policies fully resolved — blocker cleared',
      'Dark mode designs approved by stakeholder',
      'shadcn/ui selected as the component library',
      'GitHub Actions chosen for CI/CD pipeline',
      'Sprint 2 begins: API development, design system implementation, testing',
    ],
    decisions: [
      {
        id: id('dec', 7),
        meetingId: 'meeting-3',
        projectId: PROJECT_ID,
        description: 'Use shadcn/ui as the component library',
        rationale: 'Headless, accessible, matches dark mode design system perfectly',
      },
      {
        id: id('dec', 8),
        meetingId: 'meeting-3',
        projectId: PROJECT_ID,
        description: 'Use GitHub Actions for CI/CD pipeline',
        rationale: 'Native GitHub integration, free for open repos',
      },
    ],
    tasks: [
      {
        id: id('task', 7),
        meetingId: 'meeting-3',
        projectId: PROJECT_ID,
        description: 'Build task CRUD API endpoints (create, read, update, delete)',
        assignee: 'Ahmed',
        deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'in-progress',
      },
      {
        id: id('task', 8),
        meetingId: 'meeting-3',
        projectId: PROJECT_ID,
        description: 'Implement design system with shadcn/ui components',
        assignee: 'Sara',
        deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'in-progress',
      },
      {
        id: id('task', 9),
        meetingId: 'meeting-3',
        projectId: PROJECT_ID,
        description: 'Set up GitHub Actions CI/CD pipeline',
        assignee: 'Carlos',
        deadline: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'todo',
      },
      {
        id: id('task', 10),
        meetingId: 'meeting-3',
        projectId: PROJECT_ID,
        description: 'Write unit tests for all API endpoints',
        assignee: 'Miguel',
        deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'todo',
      },
    ],
    blockers: [],
    technologies: ['shadcn/ui', 'GitHub Actions', 'Next.js', 'Supabase'],
    speakers: ['Ahmed', 'Sara', 'Carlos', 'Miguel'],
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

export function seedDemoData(): void {
  if (typeof window === 'undefined') return;
  if (getProject(PROJECT_ID)) return; // already seeded

  saveProject(DEMO_PROJECT);
  DEMO_MEETINGS.forEach(saveMeeting);
}

export { PROJECT_ID as DEMO_PROJECT_ID };
