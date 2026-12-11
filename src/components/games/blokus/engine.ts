import { BLOKUS_PIECES, getAllOrientations, type Coord } from "./pieces";
import { pickScoredCandidate, type BotDifficulty } from "@/lib/aiDifficulty";

export const BLOKUS_SIZE = 20;

export interface BlokusPlayerState {
  remainingPieceIds: string[];
  placedSquares: number;
  hasPlacedFirst: boolean;
  passed: boolean;
  bonusScore: number;
  lastPieceId: string | null;
}

export interface BlokusState {
  playerCount: number;
  board: number[][]; // 20x20, -1 empty or 0..3 playerIndex
  players: BlokusPlayerState[];
  startCorners: Coord[];
  turnIndex: number;
  round: number;
  phase: "place" | "turn_done" | "game_over";
}

export function getStartCorners(playerCount: number): Coord[] {
  if (playerCount === 2) {
    return [
      [0, 0],
      [19, 19],
    ];
  }
  return [
    [0, 0],
    [0, 19],
    [19, 19],
    [19, 0],
  ].slice(0, playerCount) as Coord[];
}

export function createInitialBlokusState(playerCount: number): BlokusState {
  const allIds = BLOKUS_PIECES.map((p) => p.id);
  return {
    playerCount,
    board: Array.from({ length: BLOKUS_SIZE }, () =>
      Array<number>(BLOKUS_SIZE).fill(-1)
    ),
    players: Array.from({ length: playerCount }, () => ({
      remainingPieceIds: [...allIds],
      placedSquares: 0,
      hasPlacedFirst: false,
      passed: false,
      bonusScore: 0,
      lastPieceId: null,
    })),
    startCorners: getStartCorners(playerCount),
    turnIndex: 0,
    round: 1,
    phase: "place",
  };
}

export function canPlaceBlokusPiece(
  state: BlokusState,
  playerIdx: number,
  cells: Coord[],
  anchorR: number,
  anchorC: number
): boolean {
  const player = state.players[playerIdx];
  const corner = state.startCorners[playerIdx];
  let touchesStartCorner = false;
  let touchesOwnCorner = false;

  for (const [dr, dc] of cells) {
    const r = anchorR + dr;
    const c = anchorC + dc;
    if (r < 0 || r >= BLOKUS_SIZE || c < 0 || c >= BLOKUS_SIZE) return false;
    if (state.board[r][c] !== -1) return false;

    if (r === corner[0] && c === corner[1]) {
      touchesStartCorner = true;
    }

    // Kenar komşuluğu KENDİ RENGİNE YASAK
    const ortho: Coord[] = [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ];
    for (const [nr, nc] of ortho) {
      if (
        nr >= 0 &&
        nr < BLOKUS_SIZE &&
        nc >= 0 &&
        nc < BLOKUS_SIZE &&
        state.board[nr][nc] === playerIdx
      ) {
        return false;
      }
    }

    // Çapraz köşe teması ZORUNLU (ilk hamle hariç)
    const diag: Coord[] = [
      [r - 1, c - 1],
      [r - 1, c + 1],
      [r + 1, c - 1],
      [r + 1, c + 1],
    ];
    for (const [dr2, dc2] of diag) {
      if (
        dr2 >= 0 &&
        dr2 < BLOKUS_SIZE &&
        dc2 >= 0 &&
        dc2 < BLOKUS_SIZE &&
        state.board[dr2][dc2] === playerIdx
      ) {
        touchesOwnCorner = true;
      }
    }
  }

  return player.hasPlacedFirst ? touchesOwnCorner : touchesStartCorner;
}

export function findAnyValidMoveForPlayer(
  state: BlokusState,
  playerIdx: number
): { pieceId: string; cells: Coord[]; anchorR: number; anchorC: number } | null {
  const player = state.players[playerIdx];
  // Büyük parçaları önce tara (hem bot için iyi hem erken çıkış)
  const orderedIds = [...player.remainingPieceIds].reverse();

  for (const pieceId of orderedIds) {
    const def = BLOKUS_PIECES.find((p) => p.id === pieceId);
    if (!def) continue;
    const orients = getAllOrientations(def.cells);
    for (const cells of orients) {
      for (let r = 0; r < BLOKUS_SIZE; r++) {
        for (let c = 0; c < BLOKUS_SIZE; c++) {
          if (canPlaceBlokusPiece(state, playerIdx, cells, r, c)) {
            return { pieceId, cells, anchorR: r, anchorC: c };
          }
        }
      }
    }
  }
  return null;
}

export function applyBlokusPlacement(
  state: BlokusState,
  pieceId: string,
  cells: Coord[],
  anchorR: number,
  anchorC: number
): BlokusState {
  const playerIdx = state.turnIndex;
  const board = state.board.map((row) => [...row]);
  for (const [dr, dc] of cells) {
    board[anchorR + dr][anchorC + dc] = playerIdx;
  }

  const players = state.players.map((p, idx) => {
    if (idx !== playerIdx) return p;
    const remaining = p.remainingPieceIds.filter((id) => id !== pieceId);
    let bonusScore = p.bonusScore;
    if (remaining.length === 0) {
      bonusScore += pieceId === "I1" ? 20 : 15;
    }
    return {
      ...p,
      remainingPieceIds: remaining,
      placedSquares: p.placedSquares + cells.length,
      hasPlacedFirst: true,
      passed: remaining.length === 0,
      bonusScore,
      lastPieceId: pieceId,
    };
  });

  return {
    ...state,
    board,
    players,
    phase: "turn_done",
  };
}

export function passCurrentBlokusPlayer(state: BlokusState): BlokusState {
  const players = state.players.map((p, idx) =>
    idx === state.turnIndex ? { ...p, passed: true } : p
  );
  return {
    ...state,
    players,
    phase: "turn_done",
  };
}

export function advanceBlokusTurn(state: BlokusState): BlokusState {
  // Sıradaki oynayabilecek oyuncuyu bul
  let cur = state;
  const updatedPlayers = cur.players.map((p) => ({ ...p }));

  for (let step = 1; step <= cur.playerCount; step++) {
    const cand = (cur.turnIndex + step) % cur.playerCount;
    const p = updatedPlayers[cand];
    if (p.passed || p.remainingPieceIds.length === 0) continue;

    const testState: BlokusState = { ...cur, players: updatedPlayers };
    if (findAnyValidMoveForPlayer(testState, cand)) {
      return {
        ...testState,
        turnIndex: cand,
        round: cand <= cur.turnIndex ? cur.round + 1 : cur.round,
        phase: "place",
      };
    } else {
      updatedPlayers[cand].passed = true;
    }
  }

  return {
    ...cur,
    players: updatedPlayers,
    phase: "game_over",
  };
}

export function chooseBlokusBotMove(
  state: BlokusState,
  difficulty: BotDifficulty = "medium"
): { pieceId: string; cells: Coord[]; anchorR: number; anchorC: number } | null {
  const playerIdx = state.turnIndex;
  const player = state.players[playerIdx];
  const centerR = 9.5;
  const centerC = 9.5;

  type BlokusMove = {
    pieceId: string;
    cells: Coord[];
    anchorR: number;
    anchorC: number;
  };

  const scored: { item: BlokusMove; score: number }[] = [];
  const candidates =
    difficulty === "easy"
      ? [...player.remainingPieceIds]
      : [...player.remainingPieceIds].reverse();

  for (const pieceId of candidates) {
    const def = BLOKUS_PIECES.find((p) => p.id === pieceId);
    if (!def) continue;
    const orients = getAllOrientations(def.cells);
    for (const cells of orients) {
      for (let r = 0; r < BLOKUS_SIZE; r++) {
        for (let c = 0; c < BLOKUS_SIZE; c++) {
          if (!canPlaceBlokusPiece(state, playerIdx, cells, r, c)) continue;
          const distCenter =
            Math.abs(r - centerR) + Math.abs(c - centerC);
          const sc =
            cells.length * (difficulty === "hard" ? 14 : 10) -
            distCenter * (difficulty === "hard" ? 0.7 : 0.4);
          scored.push({
            item: { pieceId, cells, anchorR: r, anchorC: c },
            score: sc,
          });
        }
      }
    }
    if (difficulty !== "hard" && scored.length >= 16) break;
    if (difficulty === "hard" && scored.length >= 40 && def.cells.length >= 4) break;
  }

  return pickScoredCandidate(scored, difficulty);
}
