import {
  CARCASSONNE_TILES,
  getRotatedEdges,
  type CarcassonneTileDef,
  type EdgeType,
} from "./tiles";

export type MeepleFeature = "road" | "city" | "monastery";

import { pickScoredCandidate, type BotDifficulty } from "@/lib/aiDifficulty";

export interface PlacedTile {
  key: string; // "r,c"
  r: number;
  c: number;
  def: CarcassonneTileDef;
  rotation: number; // 0..3
  meeple?: {
    playerIndex: number;
    feature: MeepleFeature;
    edgeIndex?: number; // yol veya şehir kenarı ayırt etmek için
  } | null;
}

export interface CarcassonneState {
  playerCount: number;
  board: Record<string, PlacedTile>;
  deck: CarcassonneTileDef[];
  currentTile: CarcassonneTileDef | null;
  rotation: number;
  lastPlacedKey: string | null;
  scores: number[];
  meeplesLeft: number[];
  turnIndex: number;
  round: number;
  phase: "place_tile" | "place_meeple" | "turn_done" | "game_over";
  lastEventText: string | null;
}

const DIRS: [number, number, number, number][] = [
  [-1, 0, 0, 2], // Top -> komşunun Bottom'u (2)
  [0, 1, 1, 3], // Right -> komşunun Left'i (3)
  [1, 0, 2, 0], // Bottom -> komşunun Top'u (0)
  [0, -1, 3, 1], // Left -> komşunun Right'ı (1)
];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function createInitialCarcassonneState(playerCount: number): CarcassonneState {
  const startDef = CARCASSONNE_TILES[0];
  const fullDeck: CarcassonneTileDef[] = [];
  CARCASSONNE_TILES.forEach((def, idx) => {
    const copies = idx === 0 ? def.count - 1 : def.count;
    for (let i = 0; i < copies; i++) fullDeck.push(def);
  });
  const deck = shuffle(fullDeck);
  const currentTile = deck.shift() ?? null;

  return {
    playerCount,
    board: {
      "0,0": {
        key: "0,0",
        r: 0,
        c: 0,
        def: startDef,
        rotation: 0,
        meeple: null,
      },
    },
    deck,
    currentTile,
    rotation: 0,
    lastPlacedKey: null,
    scores: Array<number>(playerCount).fill(0),
    meeplesLeft: Array<number>(playerCount).fill(7),
    turnIndex: 0,
    round: 1,
    phase: "place_tile",
    lastEventText: null,
  };
}

export function canPlaceTileAt(
  board: Record<string, PlacedTile>,
  def: CarcassonneTileDef,
  rotation: number,
  r: number,
  c: number
): boolean {
  const key = `${r},${c}`;
  if (board[key]) return false;

  const edges = getRotatedEdges(def, rotation);
  let hasNeighbor = false;

  for (const [dr, dc, myEdge, oppEdge] of DIRS) {
    const nTile = board[`${r + dr},${c + dc}`];
    if (!nTile) continue;
    hasNeighbor = true;
    const nEdges = getRotatedEdges(nTile.def, nTile.rotation);
    if (edges[myEdge] !== nEdges[oppEdge]) return false;
  }

  return hasNeighbor;
}

export function getValidPlacements(
  board: Record<string, PlacedTile>,
  def: CarcassonneTileDef,
  rotation: number
): [number, number][] {
  const candidates = new Set<string>();
  Object.values(board).forEach((tile) => {
    for (const [dr, dc] of DIRS) {
      const k = `${tile.r + dr},${tile.c + dc}`;
      if (!board[k]) candidates.add(k);
    }
  });

  const valid: [number, number][] = [];
  candidates.forEach((k) => {
    const [r, c] = k.split(",").map(Number);
    if (canPlaceTileAt(board, def, rotation, r, c)) {
      valid.push([r, c]);
    }
  });
  return valid;
}

function getConnectedEdgeIndicesOnTile(
  tile: PlacedTile,
  feature: "road" | "city",
  edgeIdx: number
): number[] {
  const edges = getRotatedEdges(tile.def, tile.rotation);
  if (edges[edgeIdx] !== feature) return [];

  if (feature === "road") {
    if (tile.def.isCrossroad || tile.def.monastery) return [edgeIdx];
    return [0, 1, 2, 3].filter((i) => edges[i] === "road");
  }

  // City
  if (tile.def.citiesConnected !== false) {
    return [0, 1, 2, 3].filter((i) => edges[i] === "city");
  }
  return [edgeIdx];
}

function traverseFeature(
  board: Record<string, PlacedTile>,
  startKey: string,
  feature: "road" | "city",
  startEdge: number
): {
  tileKeys: Set<string>;
  openEnds: number;
  shields: number;
  meeples: { key: string; playerIndex: number }[];
} {
  const visitedNodes = new Set<string>();
  const tileKeys = new Set<string>();
  const meeples: { key: string; playerIndex: number }[] = [];
  const seenMeepleTile = new Set<string>();
  let openEnds = 0;
  let shields = 0;
  const countedShields = new Set<string>();

  const queue: { key: string; edge: number }[] = [
    { key: startKey, edge: startEdge },
  ];

  while (queue.length > 0) {
    const { key, edge } = queue.shift()!;
    const nodeId = `${key}#${edge}`;
    if (visitedNodes.has(nodeId)) continue;

    const tile = board[key];
    if (!tile) continue;

    const localEdges = getConnectedEdgeIndicesOnTile(tile, feature, edge);
    tileKeys.add(key);

    if (feature === "city" && tile.def.shield && !countedShields.has(key)) {
      countedShields.add(key);
      shields += 1;
    }

    for (const le of localEdges) {
      const nId = `${key}#${le}`;
      if (visitedNodes.has(nId)) continue;
      visitedNodes.add(nId);

      if (
        tile.meeple &&
        tile.meeple.feature === feature &&
        !seenMeepleTile.has(key)
      ) {
        const mEdge = tile.meeple.edgeIndex;
        if (mEdge === undefined || localEdges.includes(mEdge)) {
          seenMeepleTile.add(key);
          meeples.push({ key, playerIndex: tile.meeple.playerIndex });
        }
      }

      const [dr, dc, , oppEdge] = DIRS[le];
      const nKey = `${tile.r + dr},${tile.c + dc}`;
      if (board[nKey]) {
        queue.push({ key: nKey, edge: oppEdge });
      } else {
        openEnds += 1;
      }
    }
  }

  return { tileKeys, openEnds, shields, meeples };
}

export function getAvailableMeepleFeatures(
  state: CarcassonneState,
  tileKey: string
): { feature: MeepleFeature; label: string; edgeIndex?: number }[] {
  const tile = state.board[tileKey];
  if (!tile || state.meeplesLeft[state.turnIndex] <= 0) return [];
  const edges = getRotatedEdges(tile.def, tile.rotation);
  const out: { feature: MeepleFeature; label: string; edgeIndex?: number }[] = [];

  if (tile.def.monastery) {
    out.push({ feature: "monastery", label: "⛪ Manastır (9 Puan)" });
  }

  const roadEdge = edges.findIndex((e) => e === "road");
  if (roadEdge >= 0) {
    const res = traverseFeature(state.board, tileKey, "road", roadEdge);
    if (res.meeples.length === 0) {
      out.push({ feature: "road", label: "🛤️ Yol (+1/Karo)", edgeIndex: roadEdge });
    }
  }

  const cityEdge = edges.findIndex((e) => e === "city");
  if (cityEdge >= 0) {
    const res = traverseFeature(state.board, tileKey, "city", cityEdge);
    if (res.meeples.length === 0) {
      out.push({ feature: "city", label: "🏰 Kale (+2/Karo)", edgeIndex: cityEdge });
    }
  }

  return out;
}

function awardMajority(
  scores: number[],
  meeplesLeft: number[],
  board: Record<string, PlacedTile>,
  meeples: { key: string; playerIndex: number }[],
  points: number
): number[] {
  if (meeples.length === 0) return [];
  const counts = new Map<number, number>();
  meeples.forEach((m) => counts.set(m.playerIndex, (counts.get(m.playerIndex) ?? 0) + 1));
  const maxCount = Math.max(...counts.values());
  const winners: number[] = [];
  counts.forEach((cnt, pIdx) => {
    if (cnt === maxCount) {
      scores[pIdx] += points;
      winners.push(pIdx);
    }
  });
  meeples.forEach((m) => {
    meeplesLeft[m.playerIndex] += 1;
    if (board[m.key]) board[m.key] = { ...board[m.key], meeple: null };
  });
  return winners;
}

function resolveCompletedFeatures(state: CarcassonneState): CarcassonneState {
  const board = { ...state.board };
  const scores = [...state.scores];
  const meeplesLeft = [...state.meeplesLeft];
  const notes: string[] = [];

  const keys = Object.keys(board);

  // 1. Manastırlar
  for (const k of keys) {
    const t = board[k];
    if (t.def.monastery && t.meeple?.feature === "monastery") {
      let count = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (board[`${t.r + dr},${t.c + dc}`]) count++;
        }
      }
      if (count === 9) {
        const pIdx = t.meeple.playerIndex;
        scores[pIdx] += 9;
        meeplesLeft[pIdx] += 1;
        board[k] = { ...t, meeple: null };
        notes.push(`⛪ Manastır tamamlandı (+9 P)`);
      }
    }
  }

  // 2. Yollar ve Kaleler
  for (const k of keys) {
    const t = board[k];
    if (!t.meeple) continue;
    if (t.meeple.feature === "road") {
      const edge = t.meeple.edgeIndex ?? getRotatedEdges(t.def, t.rotation).indexOf("road");
      const res = traverseFeature(board, k, "road", edge);
      if (res.openEnds === 0 && res.meeples.length > 0) {
        const pts = res.tileKeys.size;
        awardMajority(scores, meeplesLeft, board, res.meeples, pts);
        notes.push(`🛤️ Yol tamamlandı (+${pts} P)`);
      }
    } else if (t.meeple.feature === "city") {
      const edge = t.meeple.edgeIndex ?? getRotatedEdges(t.def, t.rotation).indexOf("city");
      const res = traverseFeature(board, k, "city", edge);
      if (res.openEnds === 0 && res.meeples.length > 0) {
        const pts = res.tileKeys.size * 2 + res.shields * 2;
        awardMajority(scores, meeplesLeft, board, res.meeples, pts);
        notes.push(`🏰 Kale tamamlandı (+${pts} P)`);
      }
    }
  }

  return {
    ...state,
    board,
    scores,
    meeplesLeft,
    lastEventText: notes.length > 0 ? notes.join(" • ") : state.lastEventText,
  };
}

function scoreEndGameRemaining(state: CarcassonneState): CarcassonneState {
  const board = { ...state.board };
  const scores = [...state.scores];
  const meeplesLeft = [...state.meeplesLeft];

  for (const k of Object.keys(board)) {
    const t = board[k];
    if (!t.meeple) continue;
    if (t.meeple.feature === "monastery") {
      let count = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (board[`${t.r + dr},${t.c + dc}`]) count++;
        }
      }
      scores[t.meeple.playerIndex] += count;
      meeplesLeft[t.meeple.playerIndex] += 1;
      board[k] = { ...t, meeple: null };
    } else if (t.meeple.feature === "road") {
      const edge = t.meeple.edgeIndex ?? getRotatedEdges(t.def, t.rotation).indexOf("road");
      const res = traverseFeature(board, k, "road", edge);
      awardMajority(scores, meeplesLeft, board, res.meeples, res.tileKeys.size);
    } else if (t.meeple.feature === "city") {
      const edge = t.meeple.edgeIndex ?? getRotatedEdges(t.def, t.rotation).indexOf("city");
      const res = traverseFeature(board, k, "city", edge);
      awardMajority(
        scores,
        meeplesLeft,
        board,
        res.meeples,
        res.tileKeys.size + res.shields
      );
    }
  }

  return {
    ...state,
    board,
    scores,
    meeplesLeft,
    phase: "game_over",
  };
}

export function applyCarcassonnePlaceTile(
  state: CarcassonneState,
  r: number,
  c: number
): CarcassonneState {
  if (!state.currentTile) return state;
  const key = `${r},${c}`;
  const board: Record<string, PlacedTile> = {
    ...state.board,
    [key]: {
      key,
      r,
      c,
      def: state.currentTile,
      rotation: state.rotation,
      meeple: null,
    },
  };

  const nextState: CarcassonneState = {
    ...state,
    board,
    lastPlacedKey: key,
    phase: "place_meeple",
    lastEventText: null,
  };

  const opts = getAvailableMeepleFeatures(nextState, key);
  if (opts.length === 0) {
    return finishMeepleStep(nextState, null);
  }
  return nextState;
}

export function finishMeepleStep(
  state: CarcassonneState,
  choice: { feature: MeepleFeature; edgeIndex?: number } | null
): CarcassonneState {
  const board = { ...state.board };
  const meeplesLeft = [...state.meeplesLeft];

  if (choice && state.lastPlacedKey && meeplesLeft[state.turnIndex] > 0) {
    meeplesLeft[state.turnIndex] -= 1;
    board[state.lastPlacedKey] = {
      ...board[state.lastPlacedKey],
      meeple: {
        playerIndex: state.turnIndex,
        feature: choice.feature,
        edgeIndex: choice.edgeIndex,
      },
    };
  }

  const resolved = resolveCompletedFeatures({
    ...state,
    board,
    meeplesLeft,
  });

  if (resolved.deck.length === 0) {
    return scoreEndGameRemaining(resolved);
  }

  return {
    ...resolved,
    phase: "turn_done",
  };
}

export function advanceCarcassonneTurn(state: CarcassonneState): CarcassonneState {
  if (state.phase === "game_over") return state;
  const deck = [...state.deck];
  let nextTile = deck.shift() ?? null;

  // Eğer çekilen karo tahtada hiçbir yere sığmıyorsa yeni karo çek
  while (nextTile) {
    const fitsAny = [0, 1, 2, 3].some(
      (rot) => getValidPlacements(state.board, nextTile!, rot).length > 0
    );
    if (fitsAny) break;
    nextTile = deck.shift() ?? null;
  }

  if (!nextTile) {
    return scoreEndGameRemaining(state);
  }

  const nextIdx = (state.turnIndex + 1) % state.playerCount;
  return {
    ...state,
    deck,
    currentTile: nextTile,
    rotation: 0,
    lastPlacedKey: null,
    turnIndex: nextIdx,
    round: nextIdx === 0 ? state.round + 1 : state.round,
    phase: "place_tile",
  };
}

export function runCarcassonneBotAction(
  state: CarcassonneState,
  difficulty: BotDifficulty = "medium"
): {
  nextState: CarcassonneState;
  description: string;
} {
  if (!state.currentTile) {
    return { nextState: { ...state, phase: "game_over" }, description: "Deste bitti." };
  }

  const options: { rot: number; r: number; c: number }[] = [];
  for (let rot = 0; rot < 4; rot++) {
    const spots = getValidPlacements(state.board, state.currentTile, rot);
    spots.forEach(([r, c]) => options.push({ rot, r, c }));
  }

  if (options.length === 0) {
    return {
      nextState: { ...state, phase: "turn_done" },
      description: "Uygun yer olmadığı için karo geçti.",
    };
  }

  const pIdx = state.turnIndex;
  const baseScore = state.scores[pIdx] ?? 0;

  const scoredOptions = options.map((opt) => {
    const rotated = { ...state, rotation: opt.rot };
    const placed = applyCarcassonnePlaceTile(rotated, opt.r, opt.c);
    let bestOutcome = placed;
    let bestGain = (placed.scores[pIdx] ?? 0) - baseScore;
    let chosenFeatureLabel: string | null = null;

    if (placed.phase === "place_meeple" && placed.lastPlacedKey) {
      const mOpts = getAvailableMeepleFeatures(placed, placed.lastPlacedKey);
      const shouldPlaceMeeple =
        difficulty === "easy" ? Math.random() < 0.45 : true;
      const candidateFeat = shouldPlaceMeeple ? mOpts[0] ?? null : null;
      const done = finishMeepleStep(placed, candidateFeat);
      bestOutcome = done;
      bestGain =
        (done.scores[pIdx] ?? 0) -
        baseScore +
        (candidateFeat
          ? candidateFeat.feature === "city"
            ? 4
            : candidateFeat.feature === "monastery"
            ? 5
            : 2
          : 0);
      chosenFeatureLabel = candidateFeat ? candidateFeat.label : null;
    }

    return {
      item: { nextState: bestOutcome, chosenFeatureLabel },
      score: bestGain,
    };
  });

  const picked =
    pickScoredCandidate(scoredOptions, difficulty) ?? scoredOptions[0].item;

  return {
    nextState: picked.nextState,
    description: picked.chosenFeatureLabel
      ? `🏰 Arazi karosunu yerleştirdi ve ${picked.chosenFeatureLabel.split(" ")[1]} üstüne takipçi koydu.`
      : `🗺️ Arazi karosunu yerleştirdi.`,
  };
}
