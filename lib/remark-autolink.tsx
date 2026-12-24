import type { Root, Text, PhrasingContent } from 'mdast';
import type { MdxJsxTextElement } from 'mdast-util-mdx-jsx';
import { visitParents } from 'unist-util-visit-parents';
import itemsData from '../5e/items.json';
import itemsBaseData from '../5e/items-base.json';
import spellsXphb from '../5e/spells-xphb.json';
import spellsAu from '../5e/spells-au.json';
import spellsEfa from '../5e/spells-efa.json';
import spellsFrhof from '../5e/spells-frhof.json';
import * as fs from "node:fs"
import path from 'node:path';

const SKIP_ANCESTOR_TYPES = new Set([
  'heading',
  'link',
  'linkReference',
  'code',
  'inlineCode',
  'mdxJsxTextElement',
  'mdxJsxFlowElement',
]);

function toJsxNode(entry: AutolinkEntry, matchedText: string): MdxJsxTextElement {
  if (entry.kind === 'wiki') {
    const attributes: MdxJsxTextElement['attributes'] = [
      { type: 'mdxJsxAttribute', name: 'href', value: entry.href },
      { type: 'mdxJsxAttribute', name: 'slug', value: entry.slug },
      { type: 'mdxJsxAttribute', name: 'title', value: entry.title },
    ];

    if (entry.heading) {
      attributes.push({
        type: 'mdxJsxAttribute',
        name: 'heading',
        value: entry.heading,
      });
    }

    return {
      type: 'mdxJsxTextElement',
      name: 'WikiHover',
      attributes,
      children: [{ type: 'text', value: matchedText }],
    };
  }

  const attributes: MdxJsxTextElement['attributes'] = [
    { type: 'mdxJsxAttribute', name: 'name', value: entry.name },
  ];

  if (entry.category) {
    attributes.push({
      type: 'mdxJsxAttribute',
      name: 'category',
      value: entry.category,
    });
  }
  if (entry.href) {
    attributes.push({
      type: 'mdxJsxAttribute',
      name: 'href',
      value: entry.href,
    });
  }

  return {
    type: 'mdxJsxTextElement',
    name: 'EntityHover',
    attributes,
    children: [{ type: 'text', value: matchedText }],
  };
}

export type EntityInfo = {
  name: string;
  source: string;
  type: 'item' | 'spell';
};
type WikiTarget = {
  title: string;
  href: string;
  slug: string; // path relative to content/docs without .mdx
  heading?: string;
};

function walkMdxFiles(dir: string, base = ''): { filePath: string; relPath: string }[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: { filePath: string; relPath: string }[] = [];

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const rel = path.join(base, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkMdxFiles(full, rel));
    } else if (entry.name.endsWith('.mdx') || entry.name.endsWith('.md')) {
      results.push({ filePath: full, relPath: rel });
    }
  }
  return results;
}
function getWikiEntries():AutolinkEntry[]
{
    const DOCS_DIR = path.join(process.cwd(), 'content/docs');
  const map = new Map<string, WikiTarget>();
  const files = walkMdxFiles(DOCS_DIR);

  for (const { filePath, relPath } of files) {
    const raw = fs.readFileSync(filePath, "utf-8");
    const withoutExt = relPath.replace(/\.(mdx|md)$/, '').replace(/\\/g, '/');
    const urlPath = withoutExt.endsWith('/index')
      ? withoutExt.slice(0, -'/index'.length)
      : withoutExt === 'index'
        ? ''
        : withoutExt;
    const href = `/${urlPath}`.replace(/\/+$/, '') || '/';

    const shouldScanH1s = /^autolinkHeadings:\s*true\s*$/m.test(raw);
    if (shouldScanH1s) {
      for (const match of raw.matchAll(/^[ \t]*(?:#|##)[ \t]+([^\r\n]+)$/gm)) {
        if (match[1]) {
          let key = match[1].replace(/\*\*(.*?)\*\*/g, '$1') // bold **text**
            .replace(/__(.*?)__/g, '$1')     // bold __text__
            .replace(/\*(.*?)\*/g, '$1')     // italic *text*
            .replace(/_(.*?)_/g, '$1')       // italic _text_
            .replace(/`(.*?)`/g, '$1')       // inline code `text`
            .trim();
          map.set(key.toLowerCase(), { title: key, href: href + "#" + key.toLowerCase().replaceAll(" ", "-"), slug: withoutExt, heading: key});
        }
      }
    }

    const titleMatch = raw.match(/^---\s*[\s\S]*?title:\s*["']?([^"'\r\n]+)["']?[\s\S]*?---/);
    if (titleMatch?.[1]) {
      const title = titleMatch[1].trim();
      let key = title.replace(/\*\*(.*?)\*\*/g, '$1') // bold **text**
        .replace(/__(.*?)__/g, '$1')     // bold __text__
        .replace(/\*(.*?)\*/g, '$1')     // italic *text*
        .replace(/_(.*?)_/g, '$1')       // italic _text_
        .replace(/`(.*?)`/g, '$1')       // inline code `text`
        .toLowerCase();
      if (key.length >= 3 && !map.has(key)) {
        map.set(key, { title, href, slug: withoutExt, heading: key });
      }
    }
  }

  let outgoing:AutolinkEntry[] = [];
  for(const [key, value] of map.entries())
  {
    outgoing.push({
        kind: "wiki",
        term: key,
        title: value.title,
        href: value.href,
        slug: value.slug,
        heading: value.heading
    })
  }
  return outgoing;
}
function get5eEntries():AutolinkEntry[]
{
    const entityMap = new Map<string, EntityInfo>();
    // Register items and spells
    registerEntities(entityMap, 
    [...(itemsData.item ?? []), ...(itemsBaseData.baseitem ?? [])],
        'item'
    );
    registerEntities(entityMap, 
    [
        ...(spellsXphb.spell ?? []),
        ...(spellsAu.spell ?? []),
        ...(spellsEfa.spell ?? []),
        ...(spellsFrhof.spell ?? []),
    ],
        'spell'
    );

    let categories:Map<string, AutolinkEntry> = new Map<string, AutolinkEntry>();
    categories.set("AT", {
        kind: "5e",
        term: "Artisan's Tools",
        name: "Artisan's Tools",
        category: "Group",
        type: "GROUP"
    });
    categories.set("GS", {
        kind: "5e",
        term: "Gaming Set",
        name: "Gaming Set",
        category: "Group",
        type: "GROUP"
    })
    categories.set("INS", {
        kind: "5e",
        term: "Musical Instrument",
        name: "Musical Instrument",
        category: "Group",
        type: "GROUP"
    });
    categories.set("SCF", {
        kind: "5e",
        term: "Spellcasting Focus",
        name: "Spellcasting Focus",
        category: "Group",
        type: "GROUP"
    });
    categories.set("HS", {
        kind: "5e",
        term: "Holy Symbol",
        name: "Holy Symbol",
        category: "Group",
        type: "GROUP"
    });
    
    let outgoing:AutolinkEntry[] = [];
    for(const [key, value] of entityMap.entries())
    {
        outgoing.push({
            kind: '5e',
            term: value.name,
            name: key,
            category: value.source + " | " + value.type,
            type: value.type
        })
    }
    outgoing.push(...categories.values())
    return outgoing;
}
function registerEntities(entityMap:Map<string, EntityInfo>, entries: any[], type: 'item' | 'spell') {
  for (const entry of entries ?? []) {
    if (!entry?.name || !entry?.source) continue;
    const key = entry.name.toLowerCase();
    // Prefer 2024 core sources (XPHB / XDMG) if a duplicate name exists
    if (!entityMap.has(key) || entry.source.startsWith('X')) {
      entityMap.set(key, { name: entry.name, source: entry.source, type });
    }
  }
}

export function remarkAutolink() {
  const unifiedEntries = buildUnifiedEntries(
    getWikiEntries(),
    get5eEntries()
  );
  const { regex, lookup } = createCombinedMatcher(unifiedEntries);

  return (tree: Root) => {
    if (!regex) return;

    visitParents(tree, 'text', (node: Text, ancestors) => {
      if (ancestors.some((ancestor) => SKIP_ANCESTOR_TYPES.has(ancestor.type))) {
        return;
      }

      const parent = ancestors[ancestors.length - 1] as
        | { children?: PhrasingContent[] }
        | undefined;
      if (!parent?.children) return;

      const index = parent.children.indexOf(node);
      if (index === -1) return;

      const value = node.value;
      regex.lastIndex = 0;

      const replacementNodes: PhrasingContent[] = [];
      let lastIndex = 0;
      let match: RegExpExecArray | null;

      while ((match = regex.exec(value)) !== null) {
        const matchedText = match[0];
        const start = match.index;

        if (start > lastIndex) {
          replacementNodes.push({
            type: 'text',
            value: value.slice(lastIndex, start),
          });
        }

        const entry = lookup.get(matchedText.toLowerCase());
        if (entry) {
          replacementNodes.push(toJsxNode(entry, matchedText));
        } else {
          replacementNodes.push({ type: 'text', value: matchedText });
        }

        lastIndex = start + matchedText.length;
      }

      if (replacementNodes.length === 0) return;

      if (lastIndex < value.length) {
        replacementNodes.push({
          type: 'text',
          value: value.slice(lastIndex),
        });
      }

      parent.children.splice(index, 1, ...replacementNodes);
    });
  };
}
export type AutolinkEntry =
  | {
      kind: 'wiki';
      term: string; // normalized/display term
      title: string;
      href: string;
      slug: string;
      heading?: string;
    }
  | {
      kind: '5e';
      term: string;
      name: string;
      type:string;
      category?: string;
      href?: string;
    };

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildUnifiedEntries(
  wikiEntries: AutolinkEntry[],
  fiveEEntries: AutolinkEntry[]
): AutolinkEntry[] {
  const byKey = new Map<string, AutolinkEntry>();

  // Insert in priority order if two entries share the exact same normalized term.
  // Because we match longest-first afterwards, a longer phrase like "Steel Stance"
  // will still beat "Steel" regardless of source.
  for (const entry of [...wikiEntries, ...fiveEEntries]) {
    const key = entry.term.toLowerCase();
    if (key.length >= 2 && !byKey.has(key)) {
      byKey.set(key, entry);
    }
  }

  return [...byKey.values()].sort((a, b) => b.term.length - a.term.length);
}
function createCombinedMatcher(entries: AutolinkEntry[]) {
  const lookup = new Map<string, AutolinkEntry>();
  const escapedTerms: string[] = [];

  for (const entry of entries) {
    const key = entry.term.toLowerCase();
    if (!lookup.has(key)) {
      lookup.set(key, entry);
      escapedTerms.push(escapeRegex(entry.term));
    }
  }

  if (escapedTerms.length === 0) {
    return { regex: null, lookup };
  }

  // Word boundaries work well for ASCII words; if you match terms touching
  // non-ASCII characters (like Thai script), consider custom boundary checks
  // instead of strict \b on both sides.
  const pattern = `\\b(${escapedTerms.join('|')})\\b`;
  const regex = new RegExp(pattern, 'gi');

  return { regex, lookup };
}