'use client';

import * as HoverCard from '@radix-ui/react-hover-card';
import { useState } from 'react';
import { format5eText } from '@/lib/format-5e-text';

type EntityData = {
  name: string;
  rarity?: string;
  type?: string;
  weight?: number;
  price?: number;
  entries?: string[];
  error?: string;
};

type EntityHoverProps = {
  name: string;
  source?: string;
  type?: 'item' | 'spell';
  children: React.ReactNode;
};

export function EntityHover({
  name,
  source,
  type = 'item',
  children,
}: EntityHoverProps) {
  const [data, setData] = useState<EntityData | null>(null);
  const [loading, setLoading] = useState(false);
  
  async function handleOpenChange(open: boolean) {
    if (!open || data || loading) return;

    setLoading(true);
    try {
      const params = new URLSearchParams({ type, name });
      if (source) params.set('source', source);
      
      const res = await fetch(`/api/5e?${params.toString()}`);
      if (!res.ok) {
        setData({ name, error: 'Entry not found.' });
        return;
      }

      const json: EntityData = await res.json();
      setData(json);
    } catch {
      setData({ name, error: 'Failed to load details.' });
    } finally {
      setLoading(false);
    }
  }

  let price = "";
  if(data && data.price)
  {
    if(data.price >= 100)
    {
        price = data.price / 100 + " gp.";
    }
    else if(data.price >= 10)
    {
        price = data.price / 10 + " sp";
    }
    else
    {
        price = data.price + " cp";
    }
  }
  return (
    <HoverCard.Root openDelay={150} closeDelay={100} onOpenChange={handleOpenChange}>
      <HoverCard.Trigger asChild>
        <span className="cursor-help text-black dark:text-white underline decoration-dotted decoration-black/40 dark:decoration-white/40 underline-offset-4 transition-colors hover:decoration-black dark:hover:decoration-white">
          {children}
        </span>
      </HoverCard.Trigger>

      <HoverCard.Portal>
        <HoverCard.Content
          side="top"
          sideOffset={6}
          className="z-50 w-80 max-h-96 overflow-y-auto rounded-lg border border-black/15 bg-white p-4 text-sm text-black shadow-lg dark:border-white/20 dark:bg-black dark:text-white"
        >
          {loading && (
            <p className="text-xs text-black/60 dark:text-white/60">Loading…</p>
          )}

          {!loading && data?.error && (
            <p className="text-xs text-black/60 dark:text-white/60">{data.error}</p>
          )}

          {!loading && data && !data.error && (
            <div className="space-y-2">
              <div className="border-b border-black/10 pb-2 dark:border-white/15">
                <div className="font-semibold leading-tight">{data.name}</div>
                <div className="mt-0.5 text-xs text-black/60 dark:text-white/60">
                  {[
                    data.type,
                    data.rarity && data.rarity !== 'none' ? data.rarity : null,
                    price,
                    data.weight ? `${data.weight} lb.` : null,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </div>
              </div>

              {data.entries && data.entries.length > 0 && (
                <div className="space-y-1.5 text-xs leading-relaxed text-black/85 dark:text-white/85">
                  {data.entries.map((entry, i) => (
                    <p key={i}>{format5eText(entry, `entry-${i}`)}</p>
                  ))}
                </div>
              )}
            </div>
          )}

          <HoverCard.Arrow className="fill-white dark:fill-black" />
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}