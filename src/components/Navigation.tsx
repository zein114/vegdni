'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Brain, Sun, Moon } from 'lucide-react';
import { useTheme } from './ThemeProvider';

export default function Navigation() {
  const pathname = usePathname();
  const isHome = pathname === '/';
  const { theme, toggle } = useTheme();

  return (
    <header className="sticky top-0 z-50 border-b border-(--border)/60 bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600">
            <Brain className="h-4 w-4 text-white" />
          </div>
          <span className="font-semibold text-slate-900 dark:text-slate-100">Vegedni</span>
        </Link>

        <nav className="flex items-center gap-2">
          {isHome ? (
            <Link
              href="/projects"
              className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              Open App
            </Link>
          ) : (
            <Link
              href="/projects"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            >
              My Projects
            </Link>
          )}

          <button
            onClick={toggle}
            aria-label="Toggle theme"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-(--border) text-slate-500 transition-colors hover:border-blue-300 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
