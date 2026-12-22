'use client';

import * as HoverCard from '@radix-ui/react-hover-card';
import Link from 'next/link';
import { useState } from 'react';

type WikiHoverProps = {
  href: string;
  slug: string;
  title: string;
  heading?: string;
  children: React.ReactNode;
};

export function WikiHover({ href, slug, title, heading, children }: WikiHoverProps) {
  const [excerpt, setExcerpt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleOpenChange(open: boolean) {
    if (!open || excerpt !== null || loading) return;

    setLoading(true);
    try {
      const params = new URLSearchParams({ slug });
      if (heading) params.set('heading', heading);

      const res = await fetch(`/api/wiki-preview?${params.toString()}`);
      if (!res.ok) {
        setExcerpt('Preview unavailable.');
        return;
      }
      const data = await res.json();
      setExcerpt(data.excerpt);
    } catch {
      setExcerpt('Failed to load preview.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <HoverCard.Root openDelay={150} closeDelay={100} onOpenChange={handleOpenChange}>
      <HoverCard.Trigger asChild>
        <Link
          href={href}
          className="cursor-pointer text-black dark:text-white underline decoration-dotted decoration-black/40 dark:decoration-white/40 underline-offset-4 transition-colors hover:decoration-black dark:hover:decoration-white"
        >
          {children}
        </Link>
      </HoverCard.Trigger>

      <HoverCard.Portal>
        <HoverCard.Content
          side="top"
          sideOffset={6}
          className="z-50 w-80 rounded-lg border border-black/15 bg-white p-4 text-sm text-black shadow-lg dark:border-white/20 dark:bg-black dark:text-white"
        >
          <div className="space-y-1.5">
            <div className="border-b border-black/10 pb-1.5 font-semibold leading-tight dark:border-white/15">
              {title}
            </div>
            <p className="text-xs leading-relaxed text-black/80 dark:text-white/80 whitespace-pre-line">
              {loading ? 'Loading…' : excerpt}
            </p>
          </div>
          <HoverCard.Arrow className="fill-white dark:fill-black" />
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}