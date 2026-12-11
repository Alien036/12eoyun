import {
  OPPOSITE_PORT,
  TSURO_TILE_DEFS,
  getExitPort,
  type TsuroTileDef,
} from "./tiles";
import { pickScoredCandidate, type BotDifficulty } from "@/lib/aiDifficulty";

export const TSURO_SIZE = 6;

export interface TsuroPlacedTile {
  def: TsuroTileDef;
  rotation: number;
}

export interface TsuroToken {
  r: number; // Beklediği kare satırı (0..5)
  c: number; // Beklediği kare sütunu (0..5)
  port: number; // Giriş portu (0..7)
  alive: boolean;
  stepsSurvived: number;
  eliminatedAtRound: number;
}

export interface TsuroState {
  playerCount: number;
  board: (TsuroPlacedTile | null)[][];
  deck: TsuroTileDef[];
  hands: TsuroTileDef[][];
  tokens: TsuroToken[];
  turnIndex: number;
  round: number;
  phase: "place" | "turn_done" | "game_over";
  lastPathSegments: { r: number; c: number; p1: number; p2: number }[];
  lastEventText: string | null;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildTsuroDeck(): TsuroTileDef[] {
  const out: TsuroTileDef[] = [];
  for (let copy = 0; copy < 3; copy++) {
    TSURO_TILE_DEFS.forEach((d) => out.push(d));
  }
  return shuffle(out);
}

const START_POSITIONS: { r: number; c: number; port: number }[] = [
  { r: 0, c: 1, port: 0 },
  { r: 0, c: 4, port: 1 },
  { r: 5, c: 4, port: 4 },
  { r: 5, c: 1, port: 5 },
];

export function createInitialTsuroState(playerCount: number): TsuroState {
  const deck = buildTsuroDeck();
  const hands: TsuroTileDef[][] = [];
  for (let i = 0; i < playerCount; i++) {
    hands.push(deck.splice(0, 3));
  }

  const tokens: TsuroToken[] = START_POSITIONS.slice(0, playerCount).map(
    (sp) => ({
      r: sp.r,
      c: sp.c,
      port: sp.port,
      alive: true,
      stepsSurvived: 0,
      eliminatedAtRound: 999,
    })
  );

  return {
    playerCount,
    board: Array.from({ length: TSURO_SIZE }, () =>
      Array<TsuroPlacedTile | null>(TSURO_SIZE).fill(null)
    ),
    deck,
    hands,
    tokens,
    turnIndex: 0,
    round: 1,
    phase: "place",
    lastPathSegments: [],
    lastEventText: null,
  };
}

export function traceTokenPath(
  board: (TsuroPlacedTile | null)[][],
  token: TsuroToken
): {
  r: number;
  c: number;
  port: number;
  offBoard: boolean;
  segments: { r: number; c: number; p1: number; p2: number }[];
} {
  let { r, c, port } = token;
  const segments: { r: number; c: number; p1: number; p2: number }[] = [];
  const visited = new Set<string>();

  while (true) {
    if (r < 0 || r >= TSURO_SIZE || c < 0 || c >= TSURO_SIZE) {
      return { r, c, port, offBoard: true, segments };
    }
    const tile = board[r][c];
    if (!tile) {
      return { r, c, port, offBoard: false, segments };
    }
    const visitKey = `${r},${c},${port}`;
    if (visited.has(visitKey)) {
      return { r, c, port, offBoard: true, segments };
    }
    visited.add(visitKey);

    const exitP = getExitPort(tile.def, tile.rotation, port);
    segments.push({ r, c, p1: port, p2: exitP });
    const next = OPPOSITE_PORT[exitP];
    r += next.dr;
    c += next.dc;
    port = next.port;
  }
}

export function applyTsuroPlacement(
  state: TsuroState,
  handIndex: number,
  rotation: number
): TsuroState {
  const pIdx = state.turnIndex;
  const token = state.tokens[pIdx];
  const tileDef = state.hands[pIdx][handIndex];
  if (!token || !token.alive || !tileDef) return state;

  const board = state.board.map((row) => [...row]);
  board[token.r][token.c] = { def: tileDef, rotation };

  const deck = [...state.deck];
  const hands = state.hands.map((h) => [...h]);
  hands[pIdx].splice(handIndex, 1);
  if (deck.length > 0) {
    hands[pIdx].push(deck.shift()!);
  }

  const allSegments: { r: number; c: number; p1: number; p2: number }[] = [];
  const tokens = state.tokens.map((t) => ({ ...t }));
  const eliminatedNames: number[] = [];

  tokens.forEach((t, idx) => {
    if (!t.alive) return;
    const traced = traceTokenPath(board, t);
    if (traced.segments.length > 0) {
      t.stepsSurvived += traced.segments.length;
      if (idx === pIdx) allSegments.push(...traced.segments);
    }
    if (traced.offBoard) {
      t.alive = false;
      t.eliminatedAtRound = state.round;
      eliminatedNames.push(idx);
    } else {
      t.r = traced.r;
      t.c = traced.c;
      t.port = traced.port;
    }
  });

  // Çarpışma kontrolü: aynı kare ve port karşılıklı buluşursa ikisi de elenir
  for (let i = 0; i < tokens.length; i++) {
    for (let j = i + 1; j < tokens.length; j++) {
      if (
        tokens[i].alive &&
        tokens[j].alive &&
        tokens[i].r === tokens[j].r &&
        tokens[i].c === tokens[j].c &&
        tokens[i].port === tokens[j].port
      ) {
        tokens[i].alive = false;
        tokens[j].alive = false;
        tokens[i].eliminatedAtRound = state.round;
        tokens[j].eliminatedAtRound = state.round;
      }
    }
  }

  const aliveCount = tokens.filter((t) => t.alive).length;
  const boardFull = board.every((row) => row.every((c) => c !== null));
  const outOfCards = tokens.some(
    (t, idx) => t.alive && hands[idx].length === 0
  );

  const isGameOver = aliveCount <= 1 || boardFull || outOfCards;

  return {
    ...state,
    board,
    deck,
    hands,
    tokens,
    lastPathSegments: allSegments,
    phase: isGameOver ? "game_over" : "turn_done",
    lastEventText:
      eliminatedNames.length > 0
        ? `💥 ${eliminatedNames.length} ejderha tahta dışına çıktı!`
        : null,
  };
}

export function advanceTsuroTurn(state: TsuroState): TsuroState {
  if (state.phase === "game_over") return state;
  for (let s = 1; s <= state.playerCount; s++) {
    const nextIdx = (state.turnIndex + s) % state.playerCount;
    if (state.tokens[nextIdx].alive && state.hands[nextIdx].length > 0) {
      return {
        ...state,
        turnIndex: nextIdx,
        round: nextIdx <= state.turnIndex ? state.round + 1 : state.round,
        phase: "place",
      };
    }
  }
  return { ...state, phase: "game_over" };
}

export function chooseTsuroBotMove(
  state: TsuroState,
  difficulty: BotDifficulty = "medium"
): {
  handIndex: number;
  rotation: number;
} {
  const pIdx = state.turnIndex;
  const token = state.tokens[pIdx];
  const hand = state.hands[pIdx];

  const scored: { item: { handIndex: number; rotation: number }; score: number }[] = [];
  hand.forEach((def, handIndex) => {
    for (let rotation = 0; rotation < 4; rotation++) {
      const tempBoard = state.board.map((row) => [...row]);
      tempBoard[token.r][token.c] = { def, rotation };
      const res = traceTokenPath(tempBoard, token);
      const centerDist = Math.abs(res.r - 2.5) + Math.abs(res.c - 2.5);
      const sc = res.offBoard ? -1000 : 100 - centerDist * 8 + res.segments.length * 3;
      scored.push({ item: { handIndex, rotation }, score: sc });
    }
  });

  // Kolay modda bile mümkünse tahtadan düşmeyen hamleleri öncelikle seç
  const safeMoves = scored.filter((s) => s.score > -500);
  const pool = safeMoves.length > 0 ? safeMoves : scored;
  return (
    pickScoredCandidate(pool, difficulty) ?? { handIndex: 0, rotation: 0 }
  );
}
