'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Plus, Brain, Folder, Clock, X, ArrowRight, AlertCircle, Loader2 } from 'lucide-react';
import type { Project } from '@/lib/types';
import { getProjects, createProject } from '@/lib/db';
import { formatDistanceToNow } from 'date-fns';

function CreateProjectModal({
  onSave,
  onClose,
}: {
  onSave: (p: Project) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    if (!name.trim()) return;
    setLoading(true);
    setError('');
    try {
      const project = await createProject(name.trim(), description.trim());
      onSave(project);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm fade-in">
      <div className="w-full max-w-md rounded-2xl border border-(--border) bg-(--surface)">
        <div className="flex items-center justify-between border-b border-(--border) px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">New Project</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-(--surface-2) hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4 p-6">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Project Name
            </label>
            <input
              autoFocus
              className="w-full rounded-lg border border-(--border) bg-(--surface) px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
              placeholder="e.g. Mobile App Redesign"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && save()}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Description
            </label>
            <textarea
              className="w-full resize-none rounded-lg border border-(--border) bg-(--surface) px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
              rows={3}
              placeholder="What is this project about?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <button
            onClick={save}
            disabled={!name.trim() || loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? 'Creating…' : 'Create Project'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getProjects()
      .then(setProjects)
      .catch((err) => setError(err.message ?? 'Failed to load projects'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = (p: Project) => {
    setProjects((prev) => [p, ...prev]);
    setShowCreate(false);
  };

  // Skeleton sized to exactly match the loaded card:
  // p-5(20) + icon h-10+mb-4(56) + title h-6(24) + mt-1.5+desc-line1 h-5(26) + desc-line2 h-5(20) + mt-4+meta h-4(32) + p-5(20) = 198px
  if (loading) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <div className="h-8 w-28 skeleton rounded-lg" />
            <div className="mt-1 h-5 w-56 skeleton rounded" />
          </div>
          <div className="h-9 w-28 skeleton rounded-lg" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl border border-(--border) bg-(--surface) p-5">
              <div className="mb-4 flex items-start justify-between">
                <div className="h-10 w-10 skeleton rounded-lg" />
              </div>
              <div className="h-5 w-3/4 skeleton rounded" />
              <div className="mt-1.5 h-4 w-full skeleton rounded" />
              <div className="mt-1 h-4 w-2/3 skeleton rounded" />
              <div className="mt-4 flex items-center justify-between">
                <div className="h-3 w-1/3 skeleton rounded" />
                <div className="h-3 w-3 skeleton rounded" />
              </div>
            </div>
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

      <div className="mx-auto w-full max-w-5xl px-4 py-10 fade-in">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Projects</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {projects.length} project{projects.length !== 1 ? 's' : ''} · Upload
              meetings to build team memory
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            New Project
          </button>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-medium">Failed to load projects</p>
              <p className="mt-1">{error}</p>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Make sure{' '}
                <code className="rounded bg-(--surface-2) px-1 text-slate-600 dark:text-slate-300">NEXT_PUBLIC_SUPABASE_URL</code>{' '}
                and{' '}
                <code className="rounded bg-(--surface-2) px-1 text-slate-600 dark:text-slate-300">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{' '}
                are set in{' '}
                <code className="rounded bg-(--surface-2) px-1 text-slate-600 dark:text-slate-300">.env.local</code>.
              </p>
            </div>
          </div>
        )}

        {!error && projects.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-24 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-900/20">
              <Brain className="h-8 w-8 text-blue-400" />
            </div>
            <div>
              <p className="font-medium text-slate-700 dark:text-slate-300">No projects yet</p>
              <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
                Create your first project to start building team memory.
              </p>
            </div>
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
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
                className="group relative rounded-xl border border-(--border) bg-(--surface) p-5 transition-colors hover:border-blue-300 dark:hover:border-blue-600"
              >
                <div className="mb-4 flex items-start justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-900/20">
                    <Folder className="h-5 w-5 text-blue-500" />
                  </div>
                </div>

                <h3 className="font-semibold text-slate-800 transition-colors group-hover:text-blue-600 dark:text-slate-200 dark:group-hover:text-blue-400">
                  {project.name}
                </h3>
                {project.description && (
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-400 dark:text-slate-500">
                    {project.description}
                  </p>
                )}

                <div className="mt-4 flex items-center justify-between text-xs text-slate-400 dark:text-slate-500">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatDistanceToNow(new Date(project.createdAt), { addSuffix: true })}
                  </div>
                  <ArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
