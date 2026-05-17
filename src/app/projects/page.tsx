'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Plus, Brain, Folder, Clock, X, ArrowRight } from 'lucide-react';
import type { Project } from '@/lib/types';
import { getProjects, saveProject } from '@/lib/storage';
import { seedDemoData } from '@/lib/demo-data';
import { formatDistanceToNow } from 'date-fns';

function CreateProjectModal({ onSave, onClose }: { onSave: (p: Project) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState<Project['preferredLanguage']>('en');

  const save = () => {
    if (!name.trim()) return;
    const project: Project = {
      id: `proj-${Date.now()}`,
      name: name.trim(),
      description: description.trim(),
      preferredLanguage: language,
      createdAt: new Date().toISOString(),
      meetingCount: 0,
    };
    saveProject(project);
    onSave(project);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <h2 className="text-lg font-semibold text-white">New Project</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4 p-6">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-300">Project Name</label>
            <input
              autoFocus
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
              placeholder="e.g. Mobile App Redesign"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && save()}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-300">Description</label>
            <textarea
              className="w-full resize-none rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
              rows={3}
              placeholder="What is this project about?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-300">Preferred Language for AI Responses</label>
            <select
              className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:border-violet-500 focus:outline-none"
              value={language}
              onChange={(e) => setLanguage(e.target.value as Project['preferredLanguage'])}
            >
              <option value="auto">Auto-detect</option>
              <option value="en">English</option>
              <option value="fr">French</option>
              <option value="ar">Arabic</option>
            </select>
          </div>
          <button
            onClick={save}
            disabled={!name.trim()}
            className="w-full rounded-lg bg-violet-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Create Project
          </button>
        </div>
      </div>
    </div>
  );
}

const LANG_LABELS: Record<string, string> = { en: 'EN', fr: 'FR', ar: 'AR', auto: 'Auto' };

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    seedDemoData();
    setProjects(getProjects());
    setMounted(true);
  }, []);

  const handleSave = (p: Project) => {
    setProjects(getProjects());
    setShowCreate(false);
  };

  if (!mounted) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-40 rounded-xl skeleton" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      {showCreate && (
        <CreateProjectModal onSave={handleSave} onClose={() => setShowCreate(false)} />
      )}

      <div className="mx-auto w-full max-w-5xl px-4 py-10">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Projects</h1>
            <p className="mt-1 text-sm text-zinc-400">
              {projects.length} project{projects.length !== 1 ? 's' : ''} · Upload meetings to build team memory
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
          >
            <Plus className="h-4 w-4" />
            New Project
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-24 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-zinc-800">
              <Brain className="h-8 w-8 text-zinc-500" />
            </div>
            <div>
              <p className="font-medium text-zinc-300">No projects yet</p>
              <p className="mt-1 text-sm text-zinc-500">Create your first project to start building team memory.</p>
            </div>
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
            >
              <Plus className="h-4 w-4" />
              Create Project
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="group relative rounded-xl border border-zinc-800 bg-zinc-900 p-5 transition-all hover:border-violet-600/50 hover:bg-zinc-900/80 hover:shadow-lg hover:shadow-violet-500/5"
              >
                <div className="mb-4 flex items-start justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-600/10">
                    <Folder className="h-5 w-5 text-violet-400" />
                  </div>
                  <span className="rounded-full border border-zinc-700 px-2 py-0.5 text-xs font-medium text-zinc-500">
                    {LANG_LABELS[project.preferredLanguage]}
                  </span>
                </div>

                <h3 className="font-semibold text-white group-hover:text-violet-300 transition-colors">
                  {project.name}
                </h3>
                {project.description && (
                  <p className="mt-1.5 text-sm text-zinc-500 line-clamp-2">{project.description}</p>
                )}

                <div className="mt-4 flex items-center justify-between text-xs text-zinc-600">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatDistanceToNow(new Date(project.createdAt), { addSuffix: true })}
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="font-medium text-zinc-400">{project.meetingCount}</span>
                    <span>meeting{project.meetingCount !== 1 ? 's' : ''}</span>
                    <ArrowRight className="ml-1 h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
