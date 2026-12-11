import { pickScoredCandidate, type BotDifficulty } from "@/lib/aiDifficulty";

export type AzulColor = "blue" | "yellow" | "red" | "black" | "teal";

export const AZUL_COLORS: AzulColor[] = [
  "blue",
  "yellow",
  "red",
  "black",
  "teal",
];

export const AZUL_COLOR_META: Record<
  AzulColor,
  { label: string; bg: string; border: string; icon: string; light: string }
> = {
  blue: {
    label: "Kobalt",
    bg: "bg-sky-500",
    border: "border-sky-800",
    icon: "💠",
    light: "bg-sky-100",
  },
  yellow: {
    label: "Amber",
    bg: "bg-amber-400",
    border: "border-amber-700",
    icon: "☀️",
    light: "bg-amber-100",
  },
  red: {
    label: "Mercan",
    bg: "bg-rose-500",
    border: "border-rose-800",
    icon: "🌺",
    light: "bg-rose-100",
  },
  black: {
    label: "Obsidyen",
    bg: "bg-slate-800",
    border: "border-slate-950",
    icon: "✦",
    light: "bg-slate-200",
  },
  teal: {
    label: "Turkuaz",
    bg: "bg-teal-500",
    border: "border-teal-800",
    icon: "🌿",
    light: "bg-teal-100",
  },
};

export const FLOOR_PENALTIES = [-1, -1, -2, -2, -2, -3, -3];

export function getWallColorAt(row: number, col: number): AzulColor {
  return AZUL_COLORS[(col - row + 5) % 5];
}

export function getWallColForColor(row: number, color: AzulColor): number {
  const colorIdx = AZUL_COLORS.indexOf(color);
  return (row + colorIdx) % 5;
}

export interface AzulPatternLine {
  color: AzulColor | null;
  count: number;
}

export interface AzulPlayerBoard {
  score: number;
  patternLines: AzulPatternLine[]; // length 5, capacities 1..5
  wall: (AzulColor | null)[][]; // 5x5
  floorLine: ("first" | AzulColor)[]; // up to 7
  hasFirstToken: boolean;
}

export interface AzulState {
  playerCount: number;
  round: number;
  turnIndex: number;
  firstPlayerNextRound: number;
  bag: AzulColor[];
  discard: AzulColor[];
  factories: AzulColor[][];
  center: AzulColor[];
  firstTokenAvailable: boolean;
  boards: AzulPlayerBoard[];
  phase: "pick" | "turn_done" | "game_over";
  lastRoundSummary: string | null;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createFullBag(): AzulColor[] {
  const bag: AzulColor[] = [];
  for (const c of AZUL_COLORS) {
    for (let i = 0; i < 20; i++) bag.push(c);
  }
  return shuffle(bag);
}

function createEmptyBoard(): AzulPlayerBoard {
  return {
    score: 0,
    patternLines: Array.from({ length: 5 }, () => ({ color: null, count: 0 })),
    wall: Array.from({ length: 5 }, () => Array<AzulColor | null>(5).fill(null)),
    floorLine: [],
    hasFirstToken: false,
  };
}

function fillFactories(
  playerCount: number,
  bag: AzulColor[],
  discard: AzulColor[]
): { factories: AzulColor[][]; bag: AzulColor[]; discard: AzulColor[] } {
  const factoryCount = playerCount === 2 ? 5 : playerCount === 3 ? 7 : 9;
  let curBag = [...bag];
  let curDiscard = [...discard];
  const factories: AzulColor[][] = [];

  for (let f = 0; f < factoryCount; f++) {
    const pile: AzulColor[] = [];
    for (let k = 0; k < 4; k++) {
      if (curBag.length === 0 && curDiscard.length > 0) {
        curBag = shuffle(curDiscard);
        curDiscard = [];
      }
      const popped = curBag.pop();
      if (popped) pile.push(popped);
    }
    factories.push(pile);
  }

  return { factories, bag: curBag, discard: curDiscard };
}

export function createInitialAzulState(playerCount: number): AzulState {
  const bag = createFullBag();
  const filled = fillFactories(playerCount, bag, []);
  return {
    playerCount,
    round: 1,
    turnIndex: 0,
    firstPlayerNextRound: 0,
    bag: filled.bag,
    discard: filled.discard,
    factories: filled.factories,
    center: [],
    firstTokenAvailable: true,
    boards: Array.from({ length: playerCount }, () => createEmptyBoard()),
    phase: "pick",
    lastRoundSummary: null,
  };
}

export function canPlaceInPatternLine(
  board: AzulPlayerBoard,
  row: number,
  color: AzulColor
): boolean {
  const line = board.patternLines[row];
  const capacity = row + 1;
  if (line.count >= capacity) return false;
  if (line.color !== null && line.color !== color) return false;
  const col = getWallColForColor(row, color);
  if (board.wall[row][col] !== null) return false;
  return true;
}

export function scoreWallTile(
  wall: (AzulColor | null)[][],
  r: number,
  c: number
): number {
  let horiz = 1;
  for (let x = c - 1; x >= 0 && wall[r][x] !== null; x--) horiz++;
  for (let x = c + 1; x < 5 && wall[r][x] !== null; x++) horiz++;

  let vert = 1;
  for (let y = r - 1; y >= 0 && wall[y][c] !== null; y--) vert++;
  for (let y = r + 1; y < 5 && wall[y][c] !== null; y++) vert++;

  if (horiz === 1 && vert === 1) return 1;
  let pts = 0;
  if (horiz > 1) pts += horiz;
  if (vert > 1) pts += vert;
  return pts;
}

export function countEndGameBonuses(wall: (AzulColor | null)[][]): {
  rows: number;
  cols: number;
  colors: number;
  total: number;
} {
  let rows = 0;
  for (let r = 0; r < 5; r++) {
    if (wall[r].every((cell) => cell !== null)) rows++;
  }
  let cols = 0;
  for (let c = 0; c < 5; c++) {
    let full = true;
    for (let r = 0; r < 5; r++) {
      if (wall[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) cols++;
  }
  let colors = 0;
  for (const color of AZUL_COLORS) {
    let count = 0;
    for (let r = 0; r < 5; r++) {
      const c = getWallColForColor(r, color);
      if (wall[r][c] === color) count++;
    }
    if (count === 5) colors++;
  }
  return {
    rows,
    cols,
    colors,
    total: rows * 2 + cols * 7 + colors * 10,
  };
}

export function applyAzulMove(
  state: AzulState,
  sourceType: "factory" | "center",
  factoryIndex: number,
  color: AzulColor,
  targetRow: number | "floor"
): { nextState: AzulState; placedCount: number; floorAdded: number; scoredNow: boolean } {
  const playerIdx = state.turnIndex;
  const factories = state.factories.map((f) => [...f]);
  let center = [...state.center];
  let firstTokenAvailable = state.firstTokenAvailable;
  let firstPlayerNextRound = state.firstPlayerNextRound;
  let discard = [...state.discard];

  let pickedCount = 0;
  let tookFirst = false;

  if (sourceType === "factory") {
    const fac = factories[factoryIndex];
    const matching = fac.filter((c) => c === color);
    const rest = fac.filter((c) => c !== color);
    pickedCount = matching.length;
    factories[factoryIndex] = [];
    center = [...center, ...rest];
  } else {
    const matching = center.filter((c) => c === color);
    pickedCount = matching.length;
    center = center.filter((c) => c !== color);
    if (firstTokenAvailable) {
      firstTokenAvailable = false;
      firstPlayerNextRound = playerIdx;
      tookFirst = true;
    }
  }

  const boards = state.boards.map((b) => ({
    ...b,
    patternLines: b.patternLines.map((pl) => ({ ...pl })),
    wall: b.wall.map((row) => [...row]),
    floorLine: [...b.floorLine],
  }));

  const myBoard = boards[playerIdx];
  let overflow = 0;
  let placedCount = 0;

  if (tookFirst) {
    myBoard.hasFirstToken = true;
    if (myBoard.floorLine.length < 7) {
      myBoard.floorLine.push("first");
    }
  }

  if (targetRow === "floor" || !canPlaceInPatternLine(myBoard, targetRow, color)) {
    overflow = pickedCount;
  } else {
    const capacity = targetRow + 1;
    const line = myBoard.patternLines[targetRow];
    const space = capacity - line.count;
    const toPlace = Math.min(space, pickedCount);
    placedCount = toPlace;
    overflow = pickedCount - toPlace;
    line.color = color;
    line.count += toPlace;
  }

  let floorAdded = 0;
  for (let i = 0; i < overflow; i++) {
    if (myBoard.floorLine.length < 7) {
      myBoard.floorLine.push(color);
      floorAdded++;
    } else {
      discard.push(color);
    }
  }

  const poolEmpty =
    factories.every((f) => f.length === 0) && center.length === 0;

  if (!poolEmpty) {
    return {
      nextState: {
        ...state,
        factories,
        center,
        firstTokenAvailable,
        firstPlayerNextRound,
        boards,
        discard,
        phase: "turn_done",
      },
      placedCount,
      floorAdded,
      scoredNow: false,
    };
  }

  // Round bitti -> Duvar örme ve puanlama fazı
  let gameEnded = false;
  const roundPoints: number[] = boards.map(() => 0);

  boards.forEach((b, pIdx) => {
    let gained = 0;
    for (let r = 0; r < 5; r++) {
      const line = b.patternLines[r];
      const cap = r + 1;
      if (line.color && line.count === cap) {
        const col = getWallColForColor(r, line.color);
        b.wall[r][col] = line.color;
        gained += scoreWallTile(b.wall, r, col);
        for (let d = 0; d < cap - 1; d++) {
          discard.push(line.color);
        }
        b.patternLines[r] = { color: null, count: 0 };
      }
    }

    let penalty = 0;
    b.floorLine.forEach((item, idx) => {
      penalty += FLOOR_PENALTIES[idx] ?? 0;
      if (item !== "first") discard.push(item);
    });
    b.floorLine = [];
    b.hasFirstToken = false;

    const delta = gained + penalty;
    roundPoints[pIdx] = delta;
    b.score = Math.max(0, b.score + delta);

    if (b.wall.some((row) => row.every((cell) => cell !== null))) {
      gameEnded = true;
    }
  });

  if (gameEnded) {
    boards.forEach((b) => {
      const bonus = countEndGameBonuses(b.wall);
      b.score += bonus.total;
    });

    return {
      nextState: {
        ...state,
        factories,
        center,
        firstTokenAvailable: false,
        firstPlayerNextRound,
        boards,
        discard,
        phase: "game_over",
        lastRoundSummary: `Oyun Bitti! Duvar & Tamamlama bonusları eklendi.`,
      },
      placedCount,
      floorAdded,
      scoredNow: true,
    };
  }

  const nextFill = fillFactories(state.playerCount, state.bag, discard);
  return {
    nextState: {
      ...state,
      round: state.round + 1,
      firstPlayerNextRound,
      bag: nextFill.bag,
      discard: nextFill.discard,
      factories: nextFill.factories,
      center: [],
      firstTokenAvailable: true,
      boards,
      phase: "turn_done",
      lastRoundSummary: `Tur ${state.round} tamamlandı! Duvar puanları (${roundPoints
        .map((p, i) => `O${i + 1}: ${p >= 0 ? `+${p}` : p}`)
        .join(", ")}) işlendi.`,
    },
    placedCount,
    floorAdded,
    scoredNow: true,
  };
}

export function advanceAzulTurn(state: AzulState): AzulState {
  if (state.phase === "game_over") return state;
  const poolRefilled =
    state.center.length === 0 &&
    state.firstTokenAvailable &&
    state.factories.some((f) => f.length > 0);
  const nextIdx = poolRefilled
    ? state.firstPlayerNextRound
    : (state.turnIndex + 1) % state.playerCount;
  return {
    ...state,
    turnIndex: nextIdx,
    phase: "pick",
  };
}

export function chooseAzulBotMove(
  state: AzulState,
  difficulty: BotDifficulty = "medium"
): {
  sourceType: "factory" | "center";
  factoryIndex: number;
  color: AzulColor;
  targetRow: number | "floor";
} {
  const board = state.boards[state.turnIndex];
  const sources: {
    sourceType: "factory" | "center";
    factoryIndex: number;
    color: AzulColor;
    count: number;
  }[] = [];

  state.factories.forEach((fac, idx) => {
    const counts = new Map<AzulColor, number>();
    fac.forEach((c) => counts.set(c, (counts.get(c) ?? 0) + 1));
    counts.forEach((count, color) => {
      sources.push({ sourceType: "factory", factoryIndex: idx, color, count });
    });
  });

  const centerCounts = new Map<AzulColor, number>();
  state.center.forEach((c) => centerCounts.set(c, (centerCounts.get(c) ?? 0) + 1));
  centerCounts.forEach((count, color) => {
    sources.push({ sourceType: "center", factoryIndex: -1, color, count });
  });

  type AzulMove = {
    sourceType: "factory" | "center";
    factoryIndex: number;
    color: AzulColor;
    targetRow: number | "floor";
  };

  const candidates: { item: AzulMove; score: number }[] = [];

  for (const src of sources) {
    for (let row = 0; row < 5; row++) {
      if (!canPlaceInPatternLine(board, row, src.color)) continue;
      const cap = row + 1;
      const line = board.patternLines[row];
      const need = cap - line.count;
      const placed = Math.min(need, src.count);
      const overflow = Math.max(0, src.count - need);
      const col = getWallColForColor(row, src.color);

      // Bitişik duvar kombosunu değerlendir
      const tempWall = board.wall.map((r) => [...r]);
      tempWall[row][col] = src.color;
      const combo = scoreWallTile(tempWall, row, col);

      const completesLine = line.count + placed === cap ? 6 : 0;
      const val =
        placed * 3 + combo * (difficulty === "hard" ? 3 : 2) + completesLine - overflow * 4;
      candidates.push({
        item: {
          sourceType: src.sourceType,
          factoryIndex: src.factoryIndex,
          color: src.color,
          targetRow: row,
        },
        score: val,
      });
    }
    candidates.push({
      item: {
        sourceType: src.sourceType,
        factoryIndex: src.factoryIndex,
        color: src.color,
        targetRow: "floor",
      },
      score: -src.count * 3,
    });
  }

  return (
    pickScoredCandidate(candidates, difficulty) ?? {
      sourceType: sources[0].sourceType,
      factoryIndex: sources[0].factoryIndex,
      color: sources[0].color,
      targetRow: "floor",
    }
  );
}
