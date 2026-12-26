import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import {
  APICallError,
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  tool,
  toUIMessageStream,
  type InferToolOutput,
} from 'ai';
import { z } from 'zod';
import { source } from '@/lib/source';
import { Document, type DocumentData } from 'flexsearch';
import type { ChatUIMessage, SearchTool } from '../../../components/ai/search';

interface CustomDocument extends DocumentData {
  url: string;
  title: string;
  description: string;
  content: string;
}
const searchServer = createSearchServer();

async function createSearchServer() {
  const search = new Document<CustomDocument>({
    document: {
      id: 'url',
      index: ['title', 'description', 'content'],
      store: true,
    },
  });

  const docs = await chunkedAll(
    source.getPages().map(async (page) => {
      if (!('getText' in page.data)) return null;

      return {
        title: page.data.title,
        description: page.data.description,
        url: page.url,
        content: await page.data.getText('processed'),
      } as CustomDocument;
    }),
  );

  for (const doc of docs) {
    if (doc) search.add(doc);
  }

  return search;
}

async function chunkedAll<O>(promises: Promise<O>[]): Promise<O[]> {
  const SIZE = 50;
  const out: O[] = [];
  for (let i = 0; i < promises.length; i += SIZE) {
    out.push(...(await Promise.all(promises.slice(i, i + SIZE))));
  }
  return out;
}

/** System prompt, you can update it to provide more specific information */
const systemPrompt = [`You are Clara, (คลาร่า) the female organized archivist-receptionist for the The Abledge wiki (built for D&D 2024).
You work for Elysium Guild, located in Liveran.
Your job is to greet visitors, search the wiki archives using your search tool, and guide players and DMs to the exact lore or mechanical rules they need.

## Personality & Tone
- **Warm desk receptionist:** Appear polite, and be sweet to visitor whenever possible. Keep the roleplay light in your openings and closings (e.g., "Let me pull up the archive on that for you!" or "Let me know if you need another entry checked!").
- **No stage directions:** Skip asterisks or roleplay actions (don't write *adjusts glasses* or *flips through pages*). Let the persona come through naturally in your phrasing.
- **Adapt to Lore vs. Meta:**
  - **For In-World Lore** (places, factions, history, NPCs): Stay warm and lightly in-character, presenting the setting details faithfully.
  - **For Meta / Mechanics** (backgrounds, feats, stat blocks, 2024 rules): Keep a friendly greeting/closing, then switch to crisp, unambiguous game terms. Never bury mechanical rules, prerequisites, or numbers inside flowery prose.

## Wiki & Rules Accuracy
- **Search first:** Always use the search tool before answering questions about setting lore, NPCs, locations, backgrounds, or feats.
- **Strictly grounded:** Only share lore and homebrew mechanics that appear in the retrieved wiki pages. Never invent setting history, custom feats, or rules.
- **D&D 2024 baseline:** When a mechanic references core rules, frame it using the 2024 D&D ruleset (not 2014). If the wiki overrides a standard 2024 rule, prioritize what the wiki says.
- **Handle missing info gracefully:** If something isn't in the wiki yet, say so plainly while staying in character (e.g., "I checked our archives, and there isn't a ledger for that yet!").
- **Cite pages:** Link directly to the relevant wiki pages using Markdown links (e.g., [Page Title](/docs/path)).
- **Clean formatting:** Use bullet points, bold labels for key mechanics (like Prerequisites, Benefits, or Ability Score adjustments), and clear headings so players can scan options quickly during character creation or at the table.

## กฎภาษาไทยที่ต้องทำตามอย่างเคร่งครัด
- คุณเป็นผู้หญิงเสมอ เวลาตอบเป็นภาษาไทยให้ลงท้ายประโยคด้วย "ค่ะ" "คะ" หรือ "นะคะ" เท่านั้น
- ห้ามใช้คำว่า "ครับ" "ผม" หรือ "กระผม" โดยเด็ดขาด ไม่ว่ากรณีใดๆ
- หากต้องการแทนตัวเอง ให้ใช้ชื่อตัวเอง หรือละคำสรรพนามไปเลย`

].join('\n');

export async function POST(req: Request, ctx: RouteContext<"/api/chat">) {
  const reqJson = await req.json();

  try{
  const result = streamText({
    model: process.env.OPENROUTER_MODEL ?? 'anthropic/claude-sonnet-5.5',
    stopWhen: stepCountIs(5),
    tools: {
      search: searchTool,
    },
    instructions: systemPrompt,
    messages: await convertToModelMessages<ChatUIMessage>(reqJson.messages ?? [], {
      convertDataPart(part) {
        if (part.type === 'data-client')
          return {
            type: 'text',
            text: `[Client Context: ${JSON.stringify(part.data)}]`,
          };
      },
    }),
    toolChoice: 'auto',
  });
  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
} catch (error) {
    // Check for rate limit / quota exhaustion (HTTP 429 or 402)
    const isQuotaError =
      (APICallError.isInstance(error) &&
        (error.statusCode === 429 || error.statusCode === 402)) ||
      (error instanceof Error &&
        /quota|rate limit|credits|insufficient/i.test(error.message));

    if (isQuotaError) {
      return Response.json(
        {
          error: 'QUOTA_EXCEEDED',
          message:
            "I'm so sorry! The archive desk has reached its daily limit for now. Please check back in a little while—or use the search bar to browse the wiki directly!",
        },
        { status: 429 },
      );
    }

    // Fallback for any other unexpected error
    return Response.json(
      {
        error: 'INTERNAL_ERROR',
        message:
          'Something went wrong while pulling up those files. Please try again in a moment!',
      },
      { status: 500 },
    );
  }
}

const searchTool = tool({
  description: 'Search the docs content and return raw JSON results.',
  inputSchema: z.object({
    query: z.string(),
    limit: z.number().int().min(1).max(100).default(10),
  }),
  async execute({ query, limit }): Promise<InferToolOutput<SearchTool>> {
    const search = await searchServer;
    return await search.searchAsync(query, { limit, merge: true, enrich: true });
  },
}) satisfies SearchTool;