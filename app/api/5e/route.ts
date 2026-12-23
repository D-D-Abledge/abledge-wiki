import { NextRequest, NextResponse } from 'next/server';
import itemsData from '@/5e/items.json';
import itemsBaseData from '@/5e/items-base.json';
import spellsXphb from '@/5e/spells-xphb.json';
import spellsAu from '@/5e/spells-au.json';
import spellsEfa from '@/5e/spells-efa.json';
import spellsFrhof from '@/5e/spells-frhof.json';

const spells = [...spellsXphb.spell, ...spellsAu.spell, ...spellsEfa.spell, ...spellsFrhof.spell]
const items = [...itemsData.item, ...itemsBaseData.baseitem];

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') ?? 'item';
  const name = searchParams.get('name')?.toLowerCase();
  const source = searchParams.get('source')?.toLowerCase();

  if (type === 'spell') {
    const match = spells.find(
      (s: any) =>
        s.name.toLowerCase() === name &&
        (!source || s.source.toLowerCase() === source)
    );
    if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    let school = "";
    switch(match.school)
    {
        case "A": school = "Abjuration"; break;
        case "D": school = "Divination"; break;
        case "T": school = "Transmutation"; break;
        case "V": school = "Evocation"; break;
        case "E": school = "Enchantment"; break;
        case "N": school = "Necromancy"; break;
        case "C": school = "Conjuration"; break;
        default: school = match.school; break;
    }
    let level = "";
    if(match.level > 0) level = "Level " + match.level;
    else level = "Cantrip";
    return NextResponse.json({
      name: match.name,
      type: `${level} ${school}`,
      entries: (match.entries ?? []).filter((e: unknown) => typeof e === 'string'),
    });
  }

  const match = items.find(
    (item: any) =>
      item.name.toLowerCase() === name &&
      (!source || item.source.toLowerCase() === source)
  );
  if (!match) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  return NextResponse.json({
    name: match.name,
    rarity: match.rarity,
    type: match.type,
    weight: match.weight,
    price: match.value,
    entries: (match.entries ?? []).filter((e: unknown) => typeof e === 'string'),
  });
}