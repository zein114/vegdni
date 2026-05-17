import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import Navigation from '@/components/Navigation';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Vegedni — Team Memory That Never Forgets',
  description:
    'Transform meetings into persistent, searchable team knowledge. Extract tasks, decisions, and insights automatically.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full`}>
      <body className="flex min-h-full flex-col bg-zinc-950 text-zinc-50 antialiased">
        <Navigation />
        <main className="flex flex-1 flex-col">{children}</main>
      </body>
    </html>
  );
}
