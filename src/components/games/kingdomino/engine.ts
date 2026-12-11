import { buildKingdominoDeck, type DominoTile, type TerrainType } from "./tiles";

import { pickScoredCandidate, type BotDifficulty } from "@/lib/aiDifficulty";

export interface KingdomCell {
  terrain: TerrainType;
  crowns: number;
}

export interface DraftSlot {
  tile: DominoTile;
  pickedBy: number | null; // playerIndex
}

export interface KingdominoState {
  playerCount: number;
  deck: DominoTile[];
  kingdoms: (KingdomCell | null)[][][]; // [player][5][5]
  currentOffer: DraftSlot[];
  nextOffer: DraftSlot[];
  draftOrder: number[]; // bu turdaki seçim/yerleştirme sırası
  draftStep: number;
  round: number;
  phase: "place_and_pick" | "turn_done" | "game_over";
  pendingTile: DominoTile | null;
  placedCurrentTile: boolean;
  pickedNextTile: boolean;
  lastEventText: string | null;
}

function shuffle<T>(arr: T[]): T[] {
  const c = [...arr];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
}

function createEmptyKingdom(): (KingdomCell | null)[][] {
  const grid: (KingdomCell | null)[][] = Array.from({ length: 5 }, () =>
    Array<KingdomCell | null>(5).fill(null)
  );
  grid[2][2] = { terrain: "castle", crowns: 0 };
  return grid;
}

function drawOffer(deck: DominoTile[], count: number): DraftSlot[] {
  return deck
    .splice(0, count)
    .sort((a, b) => a.id - b.id)
    .map((tile) => ({ tile, pickedBy: null }));
}

export function createInitialKingdominoState(
  playerCount: number
): KingdominoState {
  const offerCount = playerCount === 3 ? 3 : 4;
  // 2P için 24 taş (6 tur × 4), 3P için 36 taş, 4P için 48 taş
  const full = shuffle(buildKingdominoDeck());
  const usedCount = playerCount === 2 ? 24 : playerCount === 3 ? 36 : 48;
  const deck = full.slice(0, usedCount);

  const firstOrder =
    playerCount === 2 ? [0, 1, 0, 1] : Array.from({ length: playerCount }, (_, i) => i);

  // İlk turda oyuncular sadece nextOffer'dan sırayla seçim yapar gibi başlamak yerine
  // başlangıç sırasıyla ilk tekliften sıradaki taş doğrudan aktif oyuncuya verilip nextOffer'dan taslak seçer:
  const currentOffer = drawOffer(deck, offerCount);
  firstOrder.forEach((pIdx, idx) => {
    if (currentOffer[idx]) currentOffer[idx].pickedBy = pIdx;
  });
  const nextOffer = drawOffer(deck, offerCount);

  return {
    playerCount,
    deck,
    kingdoms: Array.from({ length: playerCount }, () => createEmptyKingdom()),
    currentOffer,
    nextOffer,
    draftOrder: firstOrder,
    draftStep: 0,
    round: 1,
    phase: "place_and_pick",
    pendingTile: currentOffer[0]?.tile ?? null,
    placedCurrentTile: false,
    pickedNextTile: false,
    lastEventText: null,
  };
}

const ROT_OFFSETS: [number, number][] = [
  [0, 1], // Sağ
  [1, 0], // Aşağı
  [0, -1], // Sol
  [-1, 0], // Yukarı
];

export function canPlaceDominoAt(
  grid: (KingdomCell | null)[][],
  tile: DominoTile,
  r: number,
  c: number,
  rotation: number
): boolean {
  const [dr, dc] = ROT_OFFSETS[((rotation % 4) + 4) % 4];
  const r2 = r + dr;
  const c2 = c + dc;

  if (r < 0 || r >= 5 || c < 0 || c >= 5) return false;
  if (r2 < 0 || r2 >= 5 || c2 < 0 || c2 >= 5) return false;
  if (grid[r][c] !== null || grid[r2][c2] !== null) return false;

  const checkAdj = (cr: number, cc: number, terrain: TerrainType) => {
    const neighbors = [
      [cr - 1, cc],
      [cr + 1, cc],
      [cr, cc - 1],
      [cr, cc + 1],
    ];
    for (const [nr, nc] of neighbors) {
      if (nr < 0 || nr >= 5 || nc < 0 || nc >= 5) continue;
      const cell = grid[nr][nc];
      if (!cell) continue;
      if (cell.terrain === "castle" || cell.terrain === terrain) return true;
    }
    return false;
  };

  return checkAdj(r, c, tile.a.terrain) || checkAdj(r2, c2, tile.b.terrain);
}

export function findAllValidDominoSpots(
  grid: (KingdomCell | null)[][],
  tile: DominoTile,
  rotation: number
): [number, number][] {
  const out: [number, number][] = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (canPlaceDominoAt(grid, tile, r, c, rotation)) {
        out.push([r, c]);
      }
    }
  }
  return out;
}

export function scoreKingdom(grid: (KingdomCell | null)[][]): number {
  const visited = Array.from({ length: 5 }, () => Array<boolean>(5).fill(false));
  let total = 0;

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const cell = grid[r][c];
      if (!cell || cell.terrain === "castle" || visited[r][c]) continue;

      const target = cell.terrain;
      const queue: [number, number][] = [[r, c]];
      visited[r][c] = true;
      let size = 0;
      let crowns = 0;

      while (queue.length > 0) {
        const [cr, cc] = queue.shift()!;
        const cur = grid[cr][cc]!;
        size += 1;
        crowns += cur.crowns;

        for (const [dr, dc] of ROT_OFFSETS) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr < 0 || nr >= 5 || nc < 0 || nc >= 5) continue;
          if (visited[nr][nc]) continue;
          const nb = grid[nr][nc];
          if (nb && nb.terrain === target) {
            visited[nr][nc] = true;
            queue.push([nr, nc]);
          }
        }
      }

      total += size * crowns;
    }
  }

  return total;
}

export function applyKingdominoPlace(
  state: KingdominoState,
  r: number,
  c: number,
  rotation: number
): KingdominoState {
  if (!state.pendingTile || state.placedCurrentTile) return state;
  const pIdx = state.draftOrder[state.draftStep];
  const grid = state.kingdoms[pIdx].map((row) => [...row]);
  if (!canPlaceDominoAt(grid, state.pendingTile, r, c, rotation)) return state;

  const [dr, dc] = ROT_OFFSETS[((rotation % 4) + 4) % 4];
  grid[r][c] = { ...state.pendingTile.a };
  grid[r + dr][c + dc] = { ...state.pendingTile.b };

  const kingdoms = state.kingdoms.map((k, idx) => (idx === pIdx ? grid : k));
  const doneNow = state.nextOffer.length === 0 || state.pickedNextTile;

  return {
    ...state,
    kingdoms,
    placedCurrentTile: true,
    phase: doneNow ? "turn_done" : "place_and_pick",
  };
}

export function applyKingdominoDiscard(state: KingdominoState): KingdominoState {
  if (state.placedCurrentTile) return state;
  const doneNow = state.nextOffer.length === 0 || state.pickedNextTile;
  return {
    ...state,
    placedCurrentTile: true,
    phase: doneNow ? "turn_done" : "place_and_pick",
    lastEventText: "Taş sığmadığı için ıskartaya ayrıldı.",
  };
}

export function applyKingdominoPickNext(
  state: KingdominoState,
  offerIndex: number
): KingdominoState {
  if (state.pickedNextTile || !state.nextOffer[offerIndex]) return state;
  if (state.nextOffer[offerIndex].pickedBy !== null) return state;

  const pIdx = state.draftOrder[state.draftStep];
  const nextOffer = state.nextOffer.map((slot, idx) =>
    idx === offerIndex ? { ...slot, pickedBy: pIdx } : slot
  );

  const doneNow = state.placedCurrentTile;
  return {
    ...state,
    nextOffer,
    pickedNextTile: true,
    phase: doneNow ? "turn_done" : "place_and_pick",
  };
}

export function advanceKingdominoTurn(state: KingdominoState): KingdominoState {
  const nextStep = state.draftStep + 1;
  if (nextStep < state.draftOrder.length) {
    return {
      ...state,
      draftStep: nextStep,
      pendingTile: state.currentOffer[nextStep]?.tile ?? null,
      placedCurrentTile: false,
      pickedNextTile: false,
      phase: "place_and_pick",
      lastEventText: null,
    };
  }

  // Tüm teklif bitti -> bir sonraki turun teklifini aktif et
  if (state.nextOffer.length === 0) {
    return { ...state, phase: "game_over" };
  }

  const offerCount = state.playerCount === 3 ? 3 : 4;
  const deck = [...state.deck];
  const newCurrent = state.nextOffer;
  const newOrder = newCurrent.map((s) => s.pickedBy ?? 0);
  const newNext = deck.length >= offerCount ? drawOffer(deck, offerCount) : [];

  return {
    ...state,
    deck,
    currentOffer: newCurrent,
    nextOffer: newNext,
    draftOrder: newOrder,
    draftStep: 0,
    round: state.round + 1,
    pendingTile: newCurrent[0]?.tile ?? null,
    placedCurrentTile: false,
    pickedNextTile: false,
    phase: "place_and_pick",
    lastEventText: null,
  };
}

export function runKingdominoBotAction(
  state: KingdominoState,
  difficulty: BotDifficulty = "medium"
): {
  nextState: KingdominoState;
  description: string;
} {
  const pIdx = state.draftOrder[state.draftStep];
  const grid = state.kingdoms[pIdx];
  let cur = state;

  // 1. Mevcut taşı yerleştir (zorluk seviyesine göre krallık puanı değerlendirmesi)
  if (!cur.placedCurrentTile && cur.pendingTile) {
    const spotCandidates: { item: { r: number; c: number; rot: number }; score: number }[] = [];
    for (let rot = 0; rot < 4; rot++) {
      const spots = findAllValidDominoSpots(grid, cur.pendingTile, rot);
      for (const [r, c] of spots) {
        const test = applyKingdominoPlace(cur, r, c, rot);
        const sc = scoreKingdom(test.kingdoms[pIdx]);
        spotCandidates.push({ item: { r, c, rot }, score: sc });
      }
    }
    const pickedSpot = pickScoredCandidate(spotCandidates, difficulty);
    cur = pickedSpot
      ? applyKingdominoPlace(cur, pickedSpot.r, pickedSpot.c, pickedSpot.rot)
      : applyKingdominoDiscard(cur);
  }

  // 2. Sonraki turdan taçlı taş seç
  let pickedCrowns = 0;
  if (!cur.pickedNextTile && cur.nextOffer.length > 0) {
    const avail = cur.nextOffer
      .map((s, idx) => ({
        item: { s, idx },
        score: s.tile.a.crowns + s.tile.b.crowns,
      }))
      .filter(({ item }) => item.s.pickedBy === null);
    const chosen = pickScoredCandidate(avail, difficulty);
    if (chosen) {
      pickedCrowns = chosen.s.tile.a.crowns + chosen.s.tile.b.crowns;
      cur = applyKingdominoPickNext(cur, chosen.idx);
    }
  }

  return {
    nextState: cur,
    description: `👑 Dominosunu krallığına ekledi${
      pickedCrowns > 0 ? ` ve ${pickedCrowns} taçlı yeni taş seçti!` : "!"
    }`,
  };
}
