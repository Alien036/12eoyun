export type Coord = [number, number]; // [rowOffset, colOffset]

export interface BlokusPieceDef {
  id: string;
  name: string;
  cells: Coord[];
}

export const BLOKUS_PIECES: BlokusPieceDef[] = [
  { id: "I1", name: "1'li", cells: [[0, 0]] },
  { id: "I2", name: "2'li", cells: [[0, 0], [0, 1]] },
  { id: "I3", name: "I-3", cells: [[0, 0], [0, 1], [0, 2]] },
  { id: "L3", name: "L-3", cells: [[0, 0], [1, 0], [1, 1]] },
  { id: "I4", name: "I-4", cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
  { id: "O4", name: "Kare", cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { id: "T4", name: "T-4", cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
  { id: "L4", name: "L-4", cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
  { id: "Z4", name: "Z-4", cells: [[0, 0], [0, 1], [1, 1], [1, 2]] },
  { id: "F5", name: "F", cells: [[0, 1], [0, 2], [1, 0], [1, 1], [2, 1]] },
  { id: "I5", name: "I-5", cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]] },
  { id: "L5", name: "L-5", cells: [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1]] },
  { id: "N5", name: "N", cells: [[0, 1], [1, 1], [2, 0], [2, 1], [3, 0]] },
  { id: "P5", name: "P", cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0]] },
  { id: "T5", name: "T-5", cells: [[0, 0], [0, 1], [0, 2], [1, 1], [2, 1]] },
  { id: "U5", name: "U", cells: [[0, 0], [0, 2], [1, 0], [1, 1], [1, 2]] },
  { id: "V5", name: "V", cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]] },
  { id: "W5", name: "W", cells: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]] },
  { id: "X5", name: "Artı", cells: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]] },
  { id: "Y5", name: "Y", cells: [[0, 0], [1, 0], [1, 1], [2, 0], [3, 0]] },
  { id: "Z5", name: "Z-5", cells: [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2]] },
];

export function normalizeCells(cells: Coord[]): Coord[] {
  let minR = Infinity;
  let minC = Infinity;
  for (const [r, c] of cells) {
    if (r < minR) minR = r;
    if (c < minC) minC = c;
  }
  return cells
    .map(([r, c]): Coord => [r - minR, c - minC])
    .sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
}

export function rotateCellsCW(cells: Coord[]): Coord[] {
  return normalizeCells(cells.map(([r, c]) => [c, -r]));
}

export function flipCellsH(cells: Coord[]): Coord[] {
  return normalizeCells(cells.map(([r, c]) => [r, -c]));
}

export function getAllOrientations(cells: Coord[]): Coord[][] {
  const seen = new Set<string>();
  const out: Coord[][] = [];
  let cur = normalizeCells(cells);
  for (let flip = 0; flip < 2; flip++) {
    for (let rot = 0; rot < 4; rot++) {
      const key = cur.map(([r, c]) => `${r},${c}`).join("|");
      if (!seen.has(key)) {
        seen.add(key);
        out.push(cur);
      }
      cur = rotateCellsCW(cur);
    }
    cur = flipCellsH(cells);
  }
  return out;
}
