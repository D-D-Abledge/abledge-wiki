import React from 'react';
import { EntityHover } from '@/components/entityhover';

// Matches 5e.tools tags like {@spell Dispel Magic|XPHB} or {@condition Invisible|XPHB|custom label}
const TAG_REGEX = /\{@([a-zA-Z0-9_]+)\s+([^}]+)\}/g;

export function format5eText(text: string, keyPrefix = 't'): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let matchIndex = 0;

  for (const match of text.matchAll(TAG_REGEX)) {
    const fullMatch = match[0];
    const tagType = match[1].toLowerCase();
    const rawBody = match[2];
    const start = match.index ?? 0;

    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }

    const parts = rawBody.split('|').map((p) => p.trim());
    const primaryName = parts[0] ?? '';
    const source = parts[1] || undefined;
    // In 5e.tools, parts[2] is often custom display text when present (e.g. {@... Foo|PHB|bar})
    const customLabel = parts[2] && parts[2].length > 0 ? parts[2] : undefined;

    if (tagType === 'spell' && primaryName) {
      const displayText = customLabel ?? primaryName;
      nodes.push(
        <EntityHover
          key={`${keyPrefix}-spell-${matchIndex++}`}
          name={primaryName}
          source={source}
          type="spell"
        >
          {displayText}
        </EntityHover>
      );
    } else if (tagType === 'dc' && primaryName) {
      // {@dc 15} -> DC 15
      nodes.push(`DC ${primaryName}`);
    } else if (tagType === 'hit' || tagType === 'd20') {
      // {@hit 5} -> +5 ; {@d20 5} -> +5
      const num = Number(primaryName);
      const formatted =
        !Number.isNaN(num) && primaryName !== '' && !primaryName.startsWith('+') && !primaryName.startsWith('-')
          ? `+${primaryName}`
          : primaryName;
      nodes.push(customLabel ?? formatted);
    } else {
      // Conditions, damage, dice, items, creatures, etc. -> plain text, no link
      nodes.push(customLabel ?? primaryName);
    }

    lastIndex = start + fullMatch.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}