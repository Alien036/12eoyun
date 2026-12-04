export type TerrainType =
  | "castle"
  | "wheat"
  | "forest"
  | "lake"
  | "meadow"
  | "swamp"
  | "mine";

export interface DominoHalf {
  terrain: Exclude<TerrainType, "castle">;
  crowns: number;
}

export interface DominoTile {
  id: number; // 1..48
  a: DominoHalf;
  b: DominoHalf;
}

export const TERRAIN_META: Record<
  TerrainType,
  { label: string; bg: string; icon: string; border: string }
> = {
  castle: {
    label: "Kale",
    bg: "bg-stone-300",
    icon: "🏰",
    border: "border-stone-700",
  },
  wheat: {
    label: "Tarla",
    bg: "bg-amber-300",
    icon: "🌾",
    border: "border-amber-700",
  },
  forest: {
    label: "Orman",
    bg: "bg-emerald-600 text-white",
    icon: "🌲",
    border: "border-emerald-900",
  },
  lake: {
    label: "Göl",
    bg: "bg-sky-500 text-white",
    icon: "🌊",
    border: "border-sky-800",
  },
  meadow: {
    label: "Çayır",
    bg: "bg-lime-400",
    icon: "🌿",
    border: "border-lime-700",
  },
  swamp: {
    label: "Bataklık",
    bg: "bg-amber-700 text-white",
    icon: "🍄",
    border: "border-amber-950",
  },
  mine: {
    label: "Maden",
    bg: "bg-slate-600 text-white",
    icon: "⛰️",
    border: "border-slate-900",
  },
};

export function buildKingdominoDeck(): DominoTile[] {
  const terrains: Exclude<TerrainType, "castle">[] = [
    "wheat",
    "forest",
    "lake",
    "meadow",
    "swamp",
    "mine",
  ];
  const raw: DominoTile[] = [];
  let id = 1;
  // 48 numaralı dengeli domino seti
  for (let i = 0; i < 48; i++) {
    const t1 = terrains[i % terrains.length];
    const t2 = terrains[(i + Math.floor(i / 6)) % terrains.length];
    const crownsA = i >= 18 && i % 4 === 0 ? 1 : i >= 38 && i % 5 === 0 ? 2 : 0;
    const crownsB = i >= 24 && i % 3 === 1 ? 1 : i >= 42 ? 2 : 0;
    raw.push({
      id: id++,
      a: { terrain: t1, crowns: crownsA },
      b: { terrain: t2, crowns: crownsB },
    });
  }
  return raw;
}
