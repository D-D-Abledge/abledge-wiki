import fs from 'node:fs';
import path from 'node:path';
import type { Root, Text } from 'mdast';
import { visitParents } from 'unist-util-visit-parents';
import { Parent } from 'mdast';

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
        console.log(match[0]);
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
      'heading',
      'link',
      'linkReference',
      'heading',
      'code',
      'inlineCode',
      'mdxJsxTextElement',
      'mdxJsxFlowElement',
    ]);

    visitParents(tree, 'text', (node: Text, ancestors:Parent[]) => {
      const parent = ancestors[ancestors.length - 1] as Parent & { children?: Node[] };
      const index = parent?.children?.indexOf(node);
      if (!parent?.children || index === undefined || index < 0) return;

      if (ancestors.some((ancestor) => skipParents.has(ancestor.type))) 
        return;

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