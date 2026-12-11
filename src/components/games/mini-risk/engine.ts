import { CONTINENTS, TERRITORIES } from "./mapData";
import { getEffectiveBotDifficulty, type BotDifficulty } from "@/lib/aiDifficulty";

export type RiskSubMode = "fast10" | "conquest";

export interface TerritoryState {
  owner: number;
  troops: number;
}

export interface MiniRiskState {
  playerCount: number;
  subMode: RiskSubMode;
  territories: TerritoryState[];
  turnIndex: number;
  round: number;
  maxRounds: number;
  phase: "reinforce" | "attack" | "fortify" | "turn_done" | "game_over";
  reinforcementsLeft: number;
  eliminated: boolean[];
  lastDiceResult: {
    atkRolls: number[];
    defRolls: number[];
    atkLoss: number;
    defLoss: number;
    conquered: boolean;
    fromName: string;
    toName: string;
  } | null;
}

export function calcReinforcements(
  territories: TerritoryState[],
  playerIndex: number
): number {
  const owned = territories.filter((t) => t.owner === playerIndex).length;
  if (owned === 0) return 0;
  let total = Math.max(3, Math.floor(owned / 3));
  for (const cont of CONTINENTS) {
    const members = TERRITORIES.filter((t) => t.continentId === cont.id);
    if (members.every((m) => territories[m.id].owner === playerIndex)) {
      total += cont.bonus;
    }
  }
  return total;
}

export function createInitialMiniRiskState(
  playerCount: number,
  subMode: RiskSubMode = "fast10"
): MiniRiskState {
  const ids = TERRITORIES.map((t) => t.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }

  const territories: TerritoryState[] = Array.from(
    { length: TERRITORIES.length },
    () => ({ owner: 0, troops: 3 })
  );
  ids.forEach((tid, idx) => {
    territories[tid] = {
      owner: idx % playerCount,
      troops: 3,
    };
  });

  return {
    playerCount,
    subMode,
    territories,
    turnIndex: 0,
    round: 1,
    maxRounds: subMode === "fast10" ? 10 : 999,
    phase: "reinforce",
    reinforcementsLeft: calcReinforcements(territories, 0),
    eliminated: Array<boolean>(playerCount).fill(false),
    lastDiceResult: null,
  };
}

export function applyDeployTroop(
  state: MiniRiskState,
  territoryId: number,
  amount = 1
): MiniRiskState {
  if (state.phase !== "reinforce" || state.reinforcementsLeft <= 0) return state;
  if (state.territories[territoryId].owner !== state.turnIndex) return state;

  const give = Math.min(amount, state.reinforcementsLeft);
  const territories = state.territories.map((t, i) =>
    i === territoryId ? { ...t, troops: t.troops + give } : t
  );
  const left = state.reinforcementsLeft - give;

  return {
    ...state,
    territories,
    reinforcementsLeft: left,
    phase: left === 0 ? "attack" : "reinforce",
  };
}

function rollDice(count: number): number[] {
  return Array.from({ length: count }, () => Math.floor(Math.random() * 6) + 1).sort(
    (a, b) => b - a
  );
}

export function applyRiskAttack(
  state: MiniRiskState,
  fromId: number,
  toId: number
): MiniRiskState {
  if (state.phase !== "attack") return state;
  const fromT = state.territories[fromId];
  const toT = state.territories[toId];
  if (
    fromT.owner !== state.turnIndex ||
    toT.owner === state.turnIndex ||
    fromT.troops < 2 ||
    !TERRITORIES[fromId].neighbors.includes(toId)
  ) {
    return state;
  }

  const atkDiceCount = Math.min(3, fromT.troops - 1);
  const defDiceCount = Math.min(2, toT.troops);
  const atkRolls = rollDice(atkDiceCount);
  const defRolls = rollDice(defDiceCount);

  let atkLoss = 0;
  let defLoss = 0;
  const pairs = Math.min(atkRolls.length, defRolls.length);
  for (let i = 0; i < pairs; i++) {
    if (atkRolls[i] > defRolls[i]) defLoss++;
    else atkLoss++;
  }

  const territories = state.territories.map((t) => ({ ...t }));
  territories[fromId].troops -= atkLoss;
  territories[toId].troops -= defLoss;

  let conquered = false;
  if (territories[toId].troops <= 0) {
    conquered = true;
    const moveTroops = Math.min(territories[fromId].troops - 1, Math.max(1, atkDiceCount));
    territories[fromId].troops -= moveTroops;
    territories[toId] = {
      owner: state.turnIndex,
      troops: moveTroops,
    };
  }

  const eliminated = state.eliminated.map((_, pIdx) =>
    territories.every((t) => t.owner !== pIdx)
  );
  const aliveOwners = new Set(territories.map((t) => t.owner));
  const gameOver = aliveOwners.size <= 1;

  return {
    ...state,
    territories,
    eliminated,
    phase: gameOver ? "game_over" : "attack",
    lastDiceResult: {
      atkRolls,
      defRolls,
      atkLoss,
      defLoss,
      conquered,
      fromName: TERRITORIES[fromId].name,
      toName: TERRITORIES[toId].name,
    },
  };
}

export function applyRiskFortify(
  state: MiniRiskState,
  fromId: number,
  toId: number,
  amount = 1
): MiniRiskState {
  if (state.phase !== "fortify") return state;
  const fromT = state.territories[fromId];
  const toT = state.territories[toId];
  if (
    fromT.owner !== state.turnIndex ||
    toT.owner !== state.turnIndex ||
    fromT.troops < 2 ||
    !TERRITORIES[fromId].neighbors.includes(toId)
  ) {
    return state;
  }
  const move = Math.min(amount, fromT.troops - 1);
  const territories = state.territories.map((t, idx) => {
    if (idx === fromId) return { ...t, troops: t.troops - move };
    if (idx === toId) return { ...t, troops: t.troops + move };
    return t;
  });

  return {
    ...state,
    territories,
    phase: "turn_done",
  };
}

export function advanceMiniRiskTurn(state: MiniRiskState): MiniRiskState {
  if (state.phase === "game_over") return state;

  let nextIdx = state.turnIndex;
  let wrapped = false;
  for (let s = 1; s <= state.playerCount; s++) {
    const cand = (state.turnIndex + s) % state.playerCount;
    if (cand <= state.turnIndex) wrapped = true;
    if (!state.eliminated[cand]) {
      nextIdx = cand;
      break;
    }
  }

  const nextRound = wrapped ? state.round + 1 : state.round;
  if (nextRound > state.maxRounds) {
    return { ...state, phase: "game_over" };
  }

  return {
    ...state,
    turnIndex: nextIdx,
    round: nextRound,
    phase: "reinforce",
    reinforcementsLeft: calcReinforcements(state.territories, nextIdx),
    lastDiceResult: null,
  };
}

export function runMiniRiskBotTurn(
  state: MiniRiskState,
  difficulty: BotDifficulty = "medium"
): {
  nextState: MiniRiskState;
  description: string;
} {
  const effDiff = getEffectiveBotDifficulty(difficulty);
  let cur = state;
  const me = cur.turnIndex;

  // 1. Sınır bölgelerine takviye dağıt (Zor AI en tehlikeli/zayıf komşulu sınıra yığar)
  const myBorderIds = TERRITORIES.filter(
    (t) =>
      cur.territories[t.id].owner === me &&
      t.neighbors.some((n) => cur.territories[n].owner !== me)
  ).map((t) => t.id);

  const fallbackOwn = TERRITORIES.filter(
    (t) => cur.territories[t.id].owner === me
  ).map((t) => t.id);

  const targetList = myBorderIds.length > 0 ? myBorderIds : fallbackOwn;
  if (targetList.length > 0 && cur.reinforcementsLeft > 0) {
    let bestDeploy = targetList[Math.floor(Math.random() * targetList.length)];
    if (effDiff === "hard" && myBorderIds.length > 0) {
      bestDeploy = [...myBorderIds].sort((a, b) => {
        const tA = TERRITORIES.find((x) => x.id === a)!;
        const tB = TERRITORIES.find((x) => x.id === b)!;
        const weakEnemyA = Math.min(
          ...tA.neighbors
            .filter((n) => cur.territories[n].owner !== me)
            .map((n) => cur.territories[n].troops)
        );
        const weakEnemyB = Math.min(
          ...tB.neighbors
            .filter((n) => cur.territories[n].owner !== me)
            .map((n) => cur.territories[n].troops)
        );
        return (
          (cur.territories[b].troops - weakEnemyB) -
          (cur.territories[a].troops - weakEnemyA)
        );
      })[0];
    }
    cur = applyDeployTroop(cur, bestDeploy, cur.reinforcementsLeft);
  } else {
    cur = { ...cur, phase: "attack", reinforcementsLeft: 0 };
  }

  // 2. Zorluk seviyesine göre saldırı sayısı ve eşik
  const maxAttacks = effDiff === "hard" ? 4 : effDiff === "easy" ? 1 : 2;
  const minDiff = effDiff === "hard" ? 1 : effDiff === "easy" ? 2 : 1;

  let attacksDone = 0;
  let conqueredCount = 0;
  for (let attempt = 0; attempt < maxAttacks && cur.phase === "attack"; attempt++) {
    let bestPair: { from: number; to: number; diff: number } | null = null;
    for (const t of TERRITORIES) {
      const fromT = cur.territories[t.id];
      if (fromT.owner !== me || fromT.troops < 3) continue;
      for (const nId of t.neighbors) {
        const toT = cur.territories[nId];
        if (toT.owner === me) continue;
        const diff = fromT.troops - toT.troops;
        if (diff >= minDiff && (!bestPair || diff > bestPair.diff)) {
          bestPair = { from: t.id, to: nId, diff };
        }
      }
    }
    if (!bestPair) break;
    cur = applyRiskAttack(cur, bestPair.from, bestPair.to);
    attacksDone++;
    if (cur.lastDiceResult?.conquered) conqueredCount++;
  }

  if (cur.phase !== "game_over") {
    cur = { ...cur, phase: "turn_done" };
  }

  return {
    nextState: cur,
    description:
      attacksDone > 0
        ? `⚔️ Takviye yaptı ve ${attacksDone} saldırı düzenledi (${conqueredCount} fetih)!`
        : `🛡️ Sınırlarını güçlendirdi.`,
  };
}
