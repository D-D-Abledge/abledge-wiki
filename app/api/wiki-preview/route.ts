import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';

const DOCS_DIR = path.join(process.cwd(), 'content/docs');

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get('slug');
  const heading = searchParams.get('heading');

  if (!slug) {
    return NextResponse.json({ error: 'Missing slug' }, { status: 400 });
  }

  // Prevent directory traversal
  const resolved = path.resolve(DOCS_DIR, `${slug}.mdx`);
  const fallback = path.resolve(DOCS_DIR, `${slug}.md`);
  const filePath = fs.existsSync(resolved) ? resolved : fs.existsSync(fallback) ? fallback : null;

  if (!filePath || !filePath.startsWith(DOCS_DIR)) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const raw = fs.readFileSync(filePath, 'utf8');
  const body = raw.replace(/^---\s*[\s\S]*?---/, '').trim();

  let excerpt = body;
  if (heading) {
    const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    excerpt = extractSection(body, escaped);
    const match = excerpt.match(new RegExp(`^#{2,3}\\s+${escaped}\\s*$([\\s\\S]*?)(?=^#{1,3}\\s|$)`, 'm'));
    if (match?.[1]) {
      excerpt = match[1].trim();
    }
  }

  // Strip simple MDX/Markdown syntax for a clean preview
  const clean = excerpt
    .replace(/```[\s\S]*?```/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/[#*_`>]/g, '')
    .replace(/\n{2,}/g, '\n')
    .trim()
    .slice(0, 320);

  return NextResponse.json({ excerpt: clean || 'No preview available.' });
}
function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/_(.*?)_/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // links [text](url) -> text
    .trim();
}

function extractSection(body: string, heading?: string | null): string {
  if (!heading) return body;

  const target = stripMarkdown(heading).toLowerCase();
  const lines = body.split(/\r?\n/);

  let startIndex = -1;

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^[ \t]*#{1,6}[ \t]+(.+)$/);
    if (match && stripMarkdown(match[1]).toLowerCase() === target) {
      startIndex = i + 1; // start right AFTER the heading line
      break;
    }
  }

  // Fallback to full body if the heading wasn't found (e.g. frontmatter-only page title)
  if (startIndex === -1) return body;

  const sectionLines: string[] = [];
  for (let i = startIndex; i < lines.length; i++) {
    const line = lines[i];
    // Stop at the next heading or horizontal rule divider
    if (/^[ \t]*#{1,6}[ \t]+/.test(line) || /^[ \t]*---+[ \t]*$/.test(line)) {
      break;
    }
    sectionLines.push(line);
  }

  return sectionLines.join('\n').trim() + "..." || body;
}