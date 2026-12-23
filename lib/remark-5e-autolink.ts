import { visitParents } from 'unist-util-visit-parents';
import type { Parent, Root, Text } from 'mdast';
import itemsData from '../5e/items.json';
import itemsBaseData from '../5e/items-base.json';
import spellsXphb from '../5e/spells-xphb.json';
import spellsAu from '../5e/spells-au.json';
import spellsEfa from '../5e/spells-efa.json';
import spellsFrhof from '../5e/spells-frhof.json';

export type EntityInfo = {
  name: string;
  source: string;
  type: 'item' | 'spell';
};

export const entityMap = new Map<string, EntityInfo>();

function registerEntities(entries: any[], type: 'item' | 'spell') {
  for (const entry of entries ?? []) {
    if (!entry?.name || !entry?.source) continue;
    const key = entry.name.toLowerCase();
    // Prefer 2024 core sources (XPHB / XDMG) if a duplicate name exists
    if (!entityMap.has(key) || entry.source.startsWith('X')) {
      entityMap.set(key, { name: entry.name, source: entry.source, type });
    }
  }
}

// Register items and spells
registerEntities(
  [...(itemsData.item ?? []), ...(itemsBaseData.baseitem ?? [])],
  'item'
);
registerEntities(
  [
    ...(spellsXphb.spell ?? []),
    ...(spellsAu.spell ?? []),
    ...(spellsEfa.spell ?? []),
    ...(spellsFrhof.spell ?? []),
  ],
  'spell'
);

const sortedNames = Array.from(entityMap.keys())
  .sort((a, b) => b.length - a.length)
  .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

const pattern =
  sortedNames.length > 0 ? new RegExp(`\\b(${sortedNames.join('|')})\\b`, 'gi') : null;

export function remark5eAutolink() {
  if (!pattern) {
    return () => {};
  }

  const skipParents = [
    'heading',
    'code',
    'inlineCode',
    'heading',
    'link',
    'mdxJsxTextElement',
    'mdxJsxFlowElement',
  ];
  return (tree: Root) => {

    visitParents(tree, 'text', (node: Text, ancestors: Parent[]) => {
      const parent = ancestors[ancestors.length - 1] as Parent & { children?: Node[] };
      const index = parent?.children?.indexOf(node);
      if (!parent?.children || index === undefined || index < 0) return;

      if (ancestors.some((ancestor) => skipParents.includes(ancestor.type))) 
        return;

      const matches = Array.from(node.value.matchAll(pattern));
      if (matches.length === 0) return;

      const newNodes: any[] = [];
      let lastIndex = 0;

      for (const match of matches) {
        const start = match.index!;
        const matchedText = match[0];
        const key = matchedText.toLowerCase();
        const info = entityMap.get(key);
        if (!info) continue;

        if (start > lastIndex) {
          newNodes.push({ type: 'text', value: node.value.slice(lastIndex, start) });
        }

        newNodes.push({
          type: 'mdxJsxTextElement',
          name: 'EntityHover',
          attributes: [
            { type: 'mdxJsxAttribute', name: 'name', value: info.name },
            { type: 'mdxJsxAttribute', name: 'source', value: info.source },
            { type: 'mdxJsxAttribute', name: 'type', value: info.type },
          ],
          children: [{ type: 'text', value: matchedText }],
        });

        lastIndex = start + matchedText.length;
      }

      if (newNodes.length === 0) return;

      if (lastIndex < node.value.length) {
        newNodes.push({ type: 'text', value: node.value.slice(lastIndex) });
      }

      parent.children.splice(index, 1, ...newNodes);
      return index + newNodes.length;
    });
  };
}