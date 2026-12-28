import { NextRequest, NextResponse } from 'next/server';
import itemsData from '@/5e/items.json';
import itemsBaseData from '@/5e/items-base.json';
import spellsXphb from '@/5e/spells-xphb.json';
import spellsAu from '@/5e/spells-au.json';
import spellsEfa from '@/5e/spells-efa.json';
import spellsFrhof from '@/5e/spells-frhof.json';

const spells = [...spellsXphb.spell, ...spellsAu.spell, ...spellsEfa.spell, ...spellsFrhof.spell]
const items = [...itemsData.item, ...itemsData.itemGroup, ...itemsBaseData.baseitem];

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
  else if (type == 'item')
  {
    const match = items.find(
      (item: any) =>
        item.name.toLowerCase() === name &&
        (!source || item.source.toLowerCase() === source)
    );
    if (!match) 
    {
      let itemGroup = items.filter(x => x.group && x.group.includes(name));
      if(itemGroup.length == 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });

      return NextResponse.json({
        name: name,
        rarity: "Item Group",
        type: "Item Group",
        weight: "-",
        price: "-",
        entries: ["Following items belong in this group: \n" + itemGroup.map(x => "- " + x.name + "\n").join("\n")]
      });
    }
    let [itemType] = match.type.split("|");
    switch(match.type)
    {
      case "AT": itemType = "Artisan's Tool"; break;
      case "P": itemType = "Potion"; break;
      case "G": itemType = "Adventuring Gear"; break;
      case "TG": itemType = "Trading Goods"; break;
      case "RG": itemType = "Ring"; break;
      case "A": itemType = "Ammunition"; break;
      case "INS": itemType = "Musical Instruments"; break;
      case "MA": itemType = "Medium Armor"; break;
      case "HA": itemType = "Heavy Armor"; break;
      case "AF": itemType = "Futuristic Ammunition"; break;
      case "LA": itemType = "Light Armor"; break;
      case "SCF": itemType = "Spellcasting Focus"; 
        switch (match.scfType)
        {
          case "arcane": itemType = "Arcane " + itemType; break;
          case "druidic": itemType = "Druidic " + itemType; break;
          case "holy": itemType = "Holy Symbol"; break;
        }
      break;
      case "R": 
        if(match.firearm)
          itemType = "Firearm";
        else if(match.weaponCategory == "simple")
          itemType = "Ranged Simple Weapon";
        else
          itemType = "Ranged Martial Weapon";
        break;
      case "M":
        if(match.weaponCategory == "simple")
          itemType = "Melee Simple Weapon";
        else
          itemType = "Melee Martial Weapon";
        break;
      default: itemType = "Other"; break;
    }
    return NextResponse.json({
      name: match.name,
      rarity: match.rarity,
      type: itemType,
      weight: match.weight,
      price: match.value,
      entries: (match.entries ?? (match.items ? ["Following items belong in this group:" , ...match.items.map((x:any) => "- " + x.split("|")[0])] :[])).filter((e: unknown) => typeof e === 'string'),
    });
  }
}