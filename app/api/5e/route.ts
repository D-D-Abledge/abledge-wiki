import { NextRequest, NextResponse } from 'next/server';
import itemsData from '@/5e/items.json';
import itemsBaseData from '@/5e/items-base.json';
import spellsXphb from '@/5e/spells-xphb.json';
import spellsAu from '@/5e/spells-au.json';
import spellsEfa from '@/5e/spells-efa.json';
import spellsFrhof from '@/5e/spells-frhof.json';

const spells = [...spellsXphb.spell, ...spellsAu.spell, ...spellsEfa.spell, ...spellsFrhof.spell]
const items = [...itemsData.item, ...itemsData.itemGroup, ...itemsBaseData.baseitem];

type SpellDuration = {
  type: string;
  concentration?: boolean;
  duration?: {
    type: string;
    amount?: number;
  };
};
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') ?? 'item';
  const name = searchParams.get('name')?.toLowerCase();
  const source = searchParams.get('source')?.toLowerCase();

  if (type === 'spell') {
    let match = spells.find(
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
        case "I": school = "Illusion"; break;
        case "V": school = "Evocation"; break;
        case "E": school = "Enchantment"; break;
        case "N": school = "Necromancy"; break;
        case "C": school = "Conjuration"; break;
        default: school = match.school; break;
    }
    let level = "";
    if(match.level > 0) level = "Level " + match.level;
    else level = "Cantrip";

    let entries = [];

    let components = [];
    if(match.components.v) components.push("V");
    if(match.components.s) components.push("S");
    if(match.components.m)
    {
      if(typeof match.components.m === 'string')
        components.push("M (" + match.components.m + ")");
      else
        components.push("M (" + match.components.m.text + ")");
    }

    let duration = "";
    let d:SpellDuration = match.duration[0] as SpellDuration || undefined;
    if(d.type == "timed")
    {
      if(d.concentration)
        duration = "Concentration, up to ";
      if(d && d.duration)
        duration += d.duration.amount + " " + d.duration.type;
    }
    else if (d.type == "instant")
    {
      duration = "Instantaneous";
    }
    else
    {
      duration = d.type;
    }

    entries.push("Casting Time: " + match.time[0].number + " " + match.time[0].unit);
    entries.push("Range: " + (match.range.distance ? (match.range.distance.amount || ""): "") + " " + (match.range.distance ? match.range.distance.type: ""));
    entries.push("Components: " + components.join(", "));
    entries.push("Duration: " + duration);
    entries.push("---");
    entries.push(...(match.entries ?? []).filter((e: unknown) => typeof e === 'string'));
    return NextResponse.json({
      name: match.name,
      type: `${level} ${school}`,
      entries: entries,
    });
  }
  else if (type == 'item')
  {
    const match = items.find(
      (item: any) =>
        item.name.toLowerCase() === name &&
        (!source || item.source.toLowerCase() === source) &&
        item.source.startsWith("X")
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
    let [matchedItemType] = match.type.split("|");
    let itemType = "";
    switch(matchedItemType)
    {
      case "AT": itemType = "Artisan's Tool"; break;
      case "T": itemType = "Tool"; break;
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
      case "GS": itemType = "Gaming Set"; break;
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
    let entries = null;
    if(match.entries)
      entries = match.entries.flatMap((e:any) =>{
        if(typeof e === 'string')
          return [e];
        else if(e.type == 'list')
          return e.items.flatMap((x:any) => x.name + " " + x.entries.join(""));
        else
          return [];
      });//.filter((e: unknown) => typeof e === 'string')
    else if(matchedItemType == "R" || matchedItemType == "M")
    {
      let damageType = "";
      switch(match.dmgType)
      {
        case "P": damageType = "Piercing"; break;
        case "B": damageType = "Bludgeoning"; break;
        case "S": damageType = "Slashing"; break;
      }
      entries = [
        match.dmg1 + " " + damageType,
        match.property.map((prop:string) => lookupPropertyName(prop.split("|")[0])).join(", ") + (match.range ? " (" + match.range + " ft.)": ""),
        "Mastery: " + match.mastery.map((mastery:string) => lookupMasteryName(mastery.split("|")[0])).join(", "),
        "---",
        ...match.property.map((prop:string) => lookupProperty(prop.split("|")[0])),
        ...match.mastery.map((mastery:string) => lookupMastery(mastery.split("|")[0]))
      ]
    }
    else if(match.items)
      entries = ["Following items belong in this group:" , ...match.items.map((x:any) => "- " + x.split("|")[0])];
    else
      entries = [];

    return NextResponse.json({
      name: match.name,
      rarity: match.rarity,
      type: itemType,
      weight: match.weight,
      price: match.value,
      entries: entries,
    });
  }
}
function lookupPropertyName(abbreviation:String)
{
  let property = itemsBaseData.itemProperty.find(x => x.abbreviation == abbreviation);
  if(!property || !property.entries || property.entries.length == 0) return abbreviation;
  return property.entries[0].name;
}
function lookupProperty(abbreviation:String)
{
  let property = itemsBaseData.itemProperty.find(x => x.abbreviation == abbreviation);
  if(!property || !property.entries || property.entries.length == 0) return abbreviation;
  return property.entries[0].name + " - " + property.entries[0].entries[0];
}
function lookupMasteryName(abbreviation:String)
{
  let mastery = itemsBaseData.itemMastery.find(x => x.name == abbreviation);
  if(!mastery || mastery.entries.length == 0) return abbreviation;
  return mastery.name;
}
function lookupMastery(abbreviation:String)
{
  let mastery = itemsBaseData.itemMastery.find(x => x.name == abbreviation);
  if(!mastery || mastery.entries.length == 0) return abbreviation;
  return mastery.name + " - " + mastery.entries[0];
}