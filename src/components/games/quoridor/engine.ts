import {
  getEffectiveBotDifficulty,
  pickScoredCandidate,
  type BotDifficulty,
} from "@/lib/aiDifficulty";

export interface QuoridorWall {
  r: number; // 0..7
  c: number; // 0..7
  orientation: "h" | "v";
}

export interface QuoridorPawn {
  r: number;
  c: number;
  goalType: "row" | "col";
  goalVal: number;
  wallsLeft: number;
  movesCount: number;
}

export interface QuoridorState {
  playerCount: number;
  pawns: QuoridorPawn[];
  walls: QuoridorWall[];
  turnIndex: number;
  round: number;
  phase: "action" | "turn_done" | "game_over";
  winnerIndex: number | null;
}

export function createInitialQuoridorState(playerCount: number): QuoridorState {
  const wallsPerPlayer = playerCount === 2 ? 10 : playerCount === 3 ? 7 : 5;
  let pawns: QuoridorPawn[];
  if (playerCount === 2) {
    pawns = [
      { r: 0, c: 4, goalType: "row", goalVal: 8, wallsLeft: wallsPerPlayer, movesCount: 0 },
      { r: 8, c: 4, goalType: "row", goalVal: 0, wallsLeft: wallsPerPlayer, movesCount: 0 },
    ];
  } else if (playerCount === 3) {
    pawns = [
      { r: 0, c: 4, goalType: "row", goalVal: 8, wallsLeft: wallsPerPlayer, movesCount: 0 },
      { r: 4, c: 8, goalType: "col", goalVal: 0, wallsLeft: wallsPerPlayer, movesCount: 0 },
      { r: 8, c: 4, goalType: "row", goalVal: 0, wallsLeft: wallsPerPlayer, movesCount: 0 },
    ];
  } else {
    pawns = [
      { r: 0, c: 4, goalType: "row", goalVal: 8, wallsLeft: wallsPerPlayer, movesCount: 0 },
      { r: 4, c: 8, goalType: "col", goalVal: 0, wallsLeft: wallsPerPlayer, movesCount: 0 },
      { r: 8, c: 4, goalType: "row", goalVal: 0, wallsLeft: wallsPerPlayer, movesCount: 0 },
      { r: 4, c: 0, goalType: "col", goalVal: 8, wallsLeft: wallsPerPlayer, movesCount: 0 },
    ];
  }

  return {
    playerCount,
    pawns,
    walls: [],
    turnIndex: 0,
    round: 1,
    phase: "action",
    winnerIndex: null,
  };
}

export function isStepBlockedByWall(
  walls: QuoridorWall[],
  r1: number,
  c1: number,
  r2: number,
  c2: number
): boolean {
  if (r2 < 0 || r2 > 8 || c2 < 0 || c2 > 8) return true;
  if (r2 === r1 + 1 && c2 === c1) {
    // Aşağı iniş: yatay duvar r1'de (c1 veya c1-1)
    return walls.some(
      (w) => w.orientation === "h" && w.r === r1 && (w.c === c1 || w.c === c1 - 1)
    );
  }
  if (r2 === r1 - 1 && c2 === c1) {
    // Yukarı çıkış: yatay duvar r2'de
    return walls.some(
      (w) => w.orientation === "h" && w.r === r2 && (w.c === c1 || w.c === c1 - 1)
    );
  }
  if (c2 === c1 + 1 && r2 === r1) {
    // Sağa gidiş: dikey duvar c1'de (r1 veya r1-1)
    return walls.some(
      (w) => w.orientation === "v" && w.c === c1 && (w.r === r1 || w.r === r1 - 1)
    );
  }
  if (c2 === c1 - 1 && r2 === r1) {
    // Sola gidiş: dikey duvar c2'de
    return walls.some(
      (w) => w.orientation === "v" && w.c === c2 && (w.r === r1 || w.r === r1 - 1)
    );
  }
  return true;
}

export function shortestPathDistance(
  walls: QuoridorWall[],
  pawn: QuoridorPawn
): number {
  const visited = new Set<string>();
  const queue: { r: number; c: number; dist: number }[] = [
    { r: pawn.r, c: pawn.c, dist: 0 },
  ];
  visited.add(`${pawn.r},${pawn.c}`);

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (
      (pawn.goalType === "row" && cur.r === pawn.goalVal) ||
      (pawn.goalType === "col" && cur.c === pawn.goalVal)
    ) {
      return cur.dist;
    }

    for (const [dr, dc] of dirs) {
      const nr = cur.r + dr;
      const nc = cur.c + dc;
      const key = `${nr},${nc}`;
      if (visited.has(key)) continue;
      if (isStepBlockedByWall(walls, cur.r, cur.c, nr, nc)) continue;
      visited.add(key);
      queue.push({ r: nr, c: nc, dist: cur.dist + 1 });
    }
  }
  return Infinity;
}

export function canPlaceQuoridorWall(
  state: QuoridorState,
  r: number,
  c: number,
  orientation: "h" | "v"
): boolean {
  if (r < 0 || r > 7 || c < 0 || c > 7) return false;
  if (state.pawns[state.turnIndex].wallsLeft <= 0) return false;

  for (const w of state.walls) {
    if (w.r === r && w.c === c) return false; // aynı merkez çakışması veya X kesişimi yasak
    if (orientation === "h" && w.orientation === "h" && w.r === r && Math.abs(w.c - c) <= 1) {
      return false;
    }
    if (orientation === "v" && w.orientation === "v" && w.c === c && Math.abs(w.r - r) <= 1) {
      return false;
    }
  }

  const nextWalls: QuoridorWall[] = [...state.walls, { r, c, orientation }];
  return state.pawns.every((p) => Number.isFinite(shortestPathDistance(nextWalls, p)));
}

export function getLegalPawnMoves(
  state: QuoridorState,
  pawnIndex: number
): [number, number][] {
  const me = state.pawns[pawnIndex];
  const isOccupied = (r: number, c: number) =>
    state.pawns.some((p, i) => i !== pawnIndex && p.r === r && p.c === c);

  const moves: [number, number][] = [];
  const seen = new Set<string>();
  const add = (r: number, c: number) => {
    const k = `${r},${c}`;
    if (!seen.has(k) && !isOccupied(r, c)) {
      seen.add(k);
      moves.push([r, c]);
    }
  };

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (const [dr, dc] of dirs) {
    const nr = me.r + dr;
    const nc = me.c + dc;
    if (isStepBlockedByWall(state.walls, me.r, me.c, nr, nc)) continue;
    if (!isOccupied(nr, nc)) {
      add(nr, nc);
    } else {
      // Rakip var: düz zıplama veya yan zıplama
      const jr = nr + dr;
      const jc = nc + dc;
      if (!isStepBlockedByWall(state.walls, nr, nc, jr, jc) && !isOccupied(jr, jc)) {
        add(jr, jc);
      } else {
        const sides =
          dr !== 0
            ? [
                [0, -1],
                [0, 1],
              ]
            : [
                [-1, 0],
                [1, 0],
              ];
        for (const [sr, sc] of sides) {
          const dr2 = nr + sr;
          const dc2 = nc + sc;
          if (!isStepBlockedByWall(state.walls, nr, nc, dr2, dc2)) {
            add(dr2, dc2);
          }
        }
      }
    }
  }

  return moves;
}

export function applyQuoridorMovePawn(
  state: QuoridorState,
  r: number,
  c: number
): QuoridorState {
  const pawns = state.pawns.map((p, idx) =>
    idx === state.turnIndex
      ? { ...p, r, c, movesCount: p.movesCount + 1 }
      : p
  );
  const me = pawns[state.turnIndex];
  const won =
    (me.goalType === "row" && me.r === me.goalVal) ||
    (me.goalType === "col" && me.c === me.goalVal);

  return {
    ...state,
    pawns,
    phase: won ? "game_over" : "turn_done",
    winnerIndex: won ? state.turnIndex : null,
  };
}

export function applyQuoridorPlaceWall(
  state: QuoridorState,
  r: number,
  c: number,
  orientation: "h" | "v"
): QuoridorState {
  const pawns = state.pawns.map((p, idx) =>
    idx === state.turnIndex ? { ...p, wallsLeft: p.wallsLeft - 1 } : p
  );
  return {
    ...state,
    pawns,
    walls: [...state.walls, { r, c, orientation }],
    phase: "turn_done",
  };
}

export function advanceQuoridorTurn(state: QuoridorState): QuoridorState {
  if (state.phase === "game_over") return state;
  const nextIdx = (state.turnIndex + 1) % state.playerCount;
  return {
    ...state,
    turnIndex: nextIdx,
    round: nextIdx === 0 ? state.round + 1 : state.round,
    phase: "action",
  };
}

export function runQuoridorBotAction(
  state: QuoridorState,
  difficulty: BotDifficulty = "medium"
): {
  nextState: QuoridorState;
  description: string;
} {
  const idx = state.turnIndex;
  const me = state.pawns[idx];
  const legal = getLegalPawnMoves(state, idx);

  const scoredMoves = legal.map(([mr, mc]) => {
    const d = shortestPathDistance(state.walls, { ...me, r: mr, c: mc });
    return { item: [mr, mc] as [number, number], score: -d };
  });
  const bestDist = scoredMoves.length
    ? Math.min(...scoredMoves.map((m) => -m.score))
    : Infinity;
  const bestMove =
    pickScoredCandidate(scoredMoves, difficulty) ?? [me.r, me.c];

  // En yakın rakibin yolu kısa ve botun duvarı varsa zorluk seviyesine göre stratejik duvar koy
  const effDiff = getEffectiveBotDifficulty(difficulty);
  const oppIdx = (idx + 1) % state.playerCount;
  const opp = state.pawns[oppIdx];
  const oppDist = shortestPathDistance(state.walls, opp);
  const wallChance =
    effDiff === "hard" ? 0.8 : effDiff === "easy" ? 0.1 : 0.45;
  const wallTriggerDist = effDiff === "hard" ? 5 : 4;

  if (
    me.wallsLeft > 0 &&
    oppDist <= wallTriggerDist &&
    (effDiff === "hard" ? bestDist >= oppDist : bestDist > oppDist) &&
    Math.random() < wallChance
  ) {
    let bestWall: QuoridorWall | null = null;
    let maxGain = 0;

    for (let wr = Math.max(0, opp.r - 2); wr <= Math.min(7, opp.r + 1); wr++) {
      for (let wc = Math.max(0, opp.c - 2); wc <= Math.min(7, opp.c + 1); wc++) {
        for (const ori of ["h", "v"] as const) {
          if (!canPlaceQuoridorWall(state, wr, wc, ori)) continue;
          const nextWalls = [...state.walls, { r: wr, c: wc, orientation: ori }];
          const newOppDist = shortestPathDistance(nextWalls, opp);
          const newMyDist = shortestPathDistance(nextWalls, me);
          const curMyDist = shortestPathDistance(state.walls, me);
          const gain = (newOppDist - oppDist) - (newMyDist - curMyDist);
          if (gain > maxGain) {
            maxGain = gain;
            bestWall = { r: wr, c: wc, orientation: ori };
          }
        }
      }
    }

    if (bestWall) {
      return {
        nextState: applyQuoridorPlaceWall(state, bestWall.r, bestWall.c, bestWall.orientation),
        description: `🧱 ${bestWall.orientation === "h" ? "Yatay" : "Dikey"} duvar ile rakibin yolunu uzattı!`,
      };
    }
  }

  return {
    nextState: applyQuoridorMovePawn(state, bestMove[0], bestMove[1]),
    description: `♟️ Piyonunu (${bestMove[0] + 1}, ${bestMove[1] + 1}) karesine ilerletti.`,
  };
}
