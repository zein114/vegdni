'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Brain } from 'lucide-react';

export default function Navigation() {
  const pathname = usePathname();
  const isHome = pathname === '/';

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-800/60 bg-zinc-950/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600">
            <Brain className="h-4 w-4 text-white" />
          </div>
          <span className="font-semibold text-white">Vegedni</span>
        </Link>

        <nav className="flex items-center gap-2">
          {isHome ? (
            <Link
              href="/projects"
              className="rounded-lg bg-violet-600 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-violet-500"
            >
              Open App
            </Link>
          ) : (
            <Link
              href="/projects"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-400 transition-colors hover:text-white"
            >
              My Projects
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
