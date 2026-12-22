import fs from 'node:fs';
import path from 'node:path';
import type { Root, Text } from 'mdast';
import { visit } from 'unist-util-visit';

type WikiTarget = {
  title: string;
  href: string;
  slug: string; // path relative to content/docs without .mdx
  heading?: string;
};

const DOCS_DIR = path.join(process.cwd(), 'content/docs');

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-');
}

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
function buildWikiIndex(): Map<string, WikiTarget> {
  const map = new Map<string, WikiTarget>();
  const files = walkMdxFiles(DOCS_DIR);

  for (const { filePath, relPath } of files) {
    const raw = fs.readFileSync(filePath, 'utf8');
    const withoutExt = relPath.replace(/\.(mdx|md)$/, '').replace(/\\/g, '/');
    const urlPath = withoutExt.endsWith('/index')
      ? withoutExt.slice(0, -'/index'.length)
      : withoutExt === 'index'
        ? ''
        : withoutExt;
    const href = `/docs/${urlPath}`.replace(/\/+$/, '') || '/docs';

    const titleMatch = raw.match(/^---\s*[\s\S]*?title:\s*["']?([^"'\r\n]+)["']?[\s\S]*?---/);
    if (titleMatch?.[1]) {
      const title = titleMatch[1].trim();
      const key = title.toLowerCase();
      if (key.length >= 3 && !map.has(key)) {
        map.set(key, { title, href, slug: withoutExt });
      }
    }
  }

  return map;
}

function escapeRegex(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function remarkWikiAutolink() {
  const wikiMap = buildWikiIndex();
  const sortedTerms = Array.from(wikiMap.keys()).sort((a, b) => b.length - a.length);
  const pattern =
    sortedTerms.length > 0
      ? new RegExp(`\\b(${sortedTerms.map(escapeRegex).join('|')})\\b`, 'gi')
      : null;

  return (tree: Root) => {
    if (!pattern) return;

    const skipParents = new Set([
      'link',
      'linkReference',
      'heading',
      'code',
      'inlineCode',
      'mdxJsxTextElement',
      'mdxJsxFlowElement',
    ]);

    visit(tree, 'text', (node: Text, index, parent) => {
      if (!parent || index === undefined || skipParents.has(parent.type)) return;

      const value = node.value;
      if (!pattern.test(value)) return;
      pattern.lastIndex = 0;

      const newNodes: any[] = [];
      let lastIndex = 0;

      for (const match of value.matchAll(pattern)) {
        const matchedText = match[0];
        const start = match.index ?? 0;
        const target = wikiMap.get(matchedText.toLowerCase());
        if (!target) continue;

        if (start > lastIndex) {
          newNodes.push({ type: 'text', value: value.slice(lastIndex, start) });
        }

        newNodes.push({
          type: 'mdxJsxTextElement',
          name: 'WikiHover',
          attributes: [
            { type: 'mdxJsxAttribute', name: 'href', value: target.href },
            { type: 'mdxJsxAttribute', name: 'slug', value: target.slug },
            { type: 'mdxJsxAttribute', name: 'title', value: target.title },
            ...(target.heading
              ? [{ type: 'mdxJsxAttribute', name: 'heading', value: target.heading }]
              : []),
          ],
          children: [{ type: 'text', value: matchedText }],
        });

        lastIndex = start + matchedText.length;
      }

      if (newNodes.length === 0) return;

      if (lastIndex < value.length) {
        newNodes.push({ type: 'text', value: value.slice(lastIndex) });
      }

      parent.children.splice(index, 1, ...newNodes);
    });
  };
}