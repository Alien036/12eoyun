export type TsuroPair = [number, number];

export interface TsuroTileDef {
  id: string;
  pairs: [TsuroPair, TsuroPair, TsuroPair, TsuroPair];
}

// Port indeksleri:
// Üst: 0 (sol %33), 1 (sağ %67)
// Sağ: 2 (üst %33), 3 (alt %67)
// Alt: 4 (sağ %67), 5 (sol %33)
// Sol: 6 (alt %67), 7 (üst %33)
export const PORT_COORDS: Record<number, { x: number; y: number }> = {
  0: { x: 33, y: 0 },
  1: { x: 67, y: 0 },
  2: { x: 100, y: 33 },
  3: { x: 100, y: 67 },
  4: { x: 67, y: 100 },
  5: { x: 33, y: 100 },
  6: { x: 0, y: 67 },
  7: { x: 0, y: 33 },
};

export const OPPOSITE_PORT: Record<
  number,
  { dr: number; dc: number; port: number }
> = {
  0: { dr: -1, dc: 0, port: 5 },
  1: { dr: -1, dc: 0, port: 4 },
  2: { dr: 0, dc: 1, port: 7 },
  3: { dr: 0, dc: 1, port: 6 },
  4: { dr: 1, dc: 0, port: 1 },
  5: { dr: 1, dc: 0, port: 0 },
  6: { dr: 0, dc: -1, port: 3 },
  7: { dr: 0, dc: -1, port: 2 },
};

export const TSURO_TILE_DEFS: TsuroTileDef[] = [
  { id: "t1", pairs: [[0, 1], [2, 3], [4, 5], [6, 7]] },
  { id: "t2", pairs: [[0, 5], [1, 4], [2, 7], [3, 6]] },
  { id: "t3", pairs: [[0, 2], [1, 7], [3, 5], [4, 6]] },
  { id: "t4", pairs: [[0, 4], [1, 5], [2, 6], [3, 7]] },
  { id: "t5", pairs: [[0, 7], [1, 2], [3, 4], [5, 6]] },
  { id: "t6", pairs: [[0, 3], [1, 6], [2, 5], [4, 7]] },
  { id: "t7", pairs: [[0, 1], [2, 6], [3, 7], [4, 5]] },
  { id: "t8", pairs: [[0, 6], [1, 3], [2, 4], [5, 7]] },
  { id: "t9", pairs: [[0, 5], [1, 2], [3, 7], [4, 6]] },
  { id: "t10", pairs: [[0, 2], [1, 6], [3, 5], [4, 7]] },
  { id: "t11", pairs: [[0, 7], [1, 4], [2, 5], [3, 6]] },
  { id: "t12", pairs: [[0, 3], [1, 5], [2, 7], [4, 6]] },
];

export function rotateTsuroPairs(
  pairs: TsuroPair[],
  rotation: number
): TsuroPair[] {
  const shift = (((rotation % 4) + 4) % 4) * 2;
  return pairs.map(([a, b]) => [(a + shift) % 8, (b + shift) % 8]);
}

export function getExitPort(
  def: TsuroTileDef,
  rotation: number,
  entryPort: number
): number {
  const rotated = rotateTsuroPairs(def.pairs, rotation);
  for (const [a, b] of rotated) {
    if (a === entryPort) return b;
    if (b === entryPort) return a;
  }
  return entryPort;
}
