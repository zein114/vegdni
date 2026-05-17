import Link from 'next/link';
import {
  Brain,
  Mic,
  CheckSquare,
  Globe,
  MessageSquare,
  GitBranch,
  ArrowRight,
  Zap,
} from 'lucide-react';

const FEATURES = [
  {
    icon: Mic,
    title: 'Smart Transcription',
    desc: 'Upload audio recordings or voice notes and get clean, structured transcripts instantly.',
    color: 'text-blue-600',
    bg: 'bg-blue-50 dark:bg-blue-900/20',
  },
  {
    icon: Brain,
    title: 'Persistent Memory',
    desc: 'Every meeting enriches your project memory. Technologies chosen, decisions made, patterns learned — all remembered.',
    color: 'text-indigo-600 dark:text-indigo-400',
    bg: 'bg-indigo-50 dark:bg-indigo-900/20',
  },
  {
    icon: CheckSquare,
    title: 'Task Extraction',
    desc: 'AI automatically identifies action items, assigns owners, and tracks deadlines from natural conversation.',
    color: 'text-sky-600 dark:text-sky-400',
    bg: 'bg-sky-50 dark:bg-sky-900/20',
  },
  {
    icon: Globe,
    title: 'Multilingual',
    desc: 'French, Arabic, English, or mixed? The assistant detects language automatically and can respond in your preferred language.',
    color: 'text-blue-600',
    bg: 'bg-blue-50 dark:bg-blue-900/20',
  },
  {
    icon: MessageSquare,
    title: 'Ask Your Project',
    desc: 'Chat naturally: "Why did we make that decision?" or "What tasks are incomplete?" — get instant, cited answers.',
    color: 'text-indigo-600 dark:text-indigo-400',
    bg: 'bg-indigo-50 dark:bg-indigo-900/20',
  },
  {
    icon: GitBranch,
    title: 'Decision Tracking',
    desc: 'Never lose context. Every architectural decision is captured with rationale and surfaced when it matters.',
    color: 'text-sky-600 dark:text-sky-400',
    bg: 'bg-sky-50 dark:bg-sky-900/20',
  },
];

const STEPS = [
  { n: '01', title: 'Upload a Meeting', desc: 'Drop an audio file or paste a transcript' },
  { n: '02', title: 'AI Processes It', desc: 'Tasks, decisions, and insights extracted automatically' },
  { n: '03', title: 'Memory Grows', desc: 'Context accumulates across every meeting' },
  { n: '04', title: 'Ask Anything', desc: 'Chat with your entire project history' },
];

export default function LandingPage() {
  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="relative overflow-hidden px-4 py-24 text-center">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-0 h-[600px] w-[600px] -translate-x-1/2 rounded-full bg-blue-400/10 blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-4xl fade-in">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-1.5 text-sm text-blue-600 dark:border-blue-800 dark:bg-blue-900/20 dark:text-blue-400">
            <Zap className="h-3.5 w-3.5" />
            AI-Powered Team Memory
          </div>

          <h1 className="text-5xl font-bold leading-tight tracking-tight text-slate-900 dark:text-slate-100 sm:text-6xl lg:text-7xl">
            Teams don&apos;t fail because
            <br />
            <span className="bg-gradient-to-r from-blue-600 to-blue-400 bg-clip-text text-transparent">
              they lack meetings.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-500 dark:text-slate-400">
            They fail because{' '}
            <span className="font-medium text-slate-700 dark:text-slate-300">decisions, tasks, and context disappear</span> between
            them. Vegedni creates a persistent multilingual memory layer for collaborative work.
          </p>

          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link
              href="/projects"
              className="group inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Start Building Memory
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-16 grid grid-cols-2 gap-6 sm:gap-12">
            {[
              { n: '< 30s', label: 'Meeting to insights' },
              { n: '∞', label: 'Memory capacity' },
            ].map((s) => (
              <div key={s.label} className="text-center">
                <p className="text-3xl font-bold text-slate-900 dark:text-slate-100">{s.n}</p>
                <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-(--border) bg-(--surface-2) px-4 py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-12 text-center text-3xl font-bold text-slate-900 dark:text-slate-100">How it works</h2>
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <div key={i} className="text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-xl font-bold text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
                  {step.n}
                </div>
                <h3 className="font-semibold text-slate-800 dark:text-slate-200">{step.title}</h3>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="px-4 py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-3 text-center text-3xl font-bold text-slate-900 dark:text-slate-100">
            Everything your team needs
          </h2>
          <p className="mb-12 text-center text-slate-500 dark:text-slate-400">
            Not just summarization — a complete knowledge management system.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-xl border border-(--border) bg-(--surface) p-6 transition-colors hover:border-blue-200 dark:hover:border-blue-700"
                >
                  <div className={`mb-4 inline-flex rounded-lg p-2.5 ${f.bg}`}>
                    <Icon className={`h-5 w-5 ${f.color}`} />
                  </div>
                  <h3 className="font-semibold text-slate-800 dark:text-slate-200">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-(--border) px-4 py-20 text-center">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-100">Ready to never lose context again?</h2>
          <p className="mt-4 text-slate-500 dark:text-slate-400">
            Upload your first meeting and watch your team&apos;s knowledge compound.
          </p>
          <Link
            href="/projects"
            className="mt-8 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-8 py-3.5 text-base font-semibold text-white transition-colors hover:bg-blue-700"
          >
            Get Started
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
