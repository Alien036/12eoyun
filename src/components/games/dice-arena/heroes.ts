import { getEffectiveBotDifficulty, type BotDifficulty } from "@/lib/aiDifficulty";

export type HeroId = "knight" | "mage" | "ninja" | "robot";

export interface HeroDef {
  id: HeroId;
  name: string;
  icon: string;
  maxHp: number;
  passiveTitle: string;
  passiveDesc: string;
  comboDesc: string;
  gradient: string;
}

export const ARENA_HEROES: HeroDef[] = [
  {
    id: "knight",
    name: "Şövalye Demir",
    icon: "🛡️",
    maxHp: 30,
    passiveTitle: "Çelik Zırh",
    passiveDesc: "Her Kalkan zarı +1 ekstra zırh verir.",
    comboDesc: "3× Kılıç: Kalkan delen +4 Ağır Darbe!",
    gradient: "from-sky-500 to-blue-700",
  },
  {
    id: "mage",
    name: "Büyücü Nova",
    icon: "🔮",
    maxHp: 26,
    passiveTitle: "Arkana Akımı",
    passiveDesc: "Her Yıldırım zarı +1 büyü hasarı verir.",
    comboDesc: "3× Yıldırım: Tüm rakiplere 3 alan şoku!",
    gradient: "from-purple-500 to-indigo-700",
  },
  {
    id: "ninja",
    name: "Ninja Gölge",
    icon: "🥷",
    maxHp: 27,
    passiveTitle: "Gölge Kesik",
    passiveDesc: "3+ Kılıç gelirse +2 Kritik Hasar!",
    comboDesc: "3× Ulti: Zırhı yok sayan 8 Suikast hasarı!",
    gradient: "from-rose-500 to-red-700",
  },
  {
    id: "robot",
    name: "Robot Titan",
    icon: "🤖",
    maxHp: 29,
    passiveTitle: "Nano Tamir",
    passiveDesc: "Kalp zarları +1 Zırh da üretir.",
    comboDesc: "3× Kalp: +4 Can ve +3 Kalkan yenileme!",
    gradient: "from-emerald-500 to-teal-700",
  },
];

export type ArenaDieFace = "sword" | "shield" | "lightning" | "heart" | "ulti";

export const ARENA_DIE_META: Record<
  ArenaDieFace,
  { label: string; icon: string; bg: string; desc: string }
> = {
  sword: { label: "Kılıç", icon: "⚔️", bg: "bg-rose-200", desc: "1 Hasar (kalkanı aşındırır)" },
  shield: { label: "Kalkan", icon: "🛡️", bg: "bg-sky-200", desc: "+2 Zırh (max 12)" },
  lightning: { label: "Yıldırım", icon: "⚡", bg: "bg-amber-200", desc: "1 Delici Hasar (zırhı yok sayar)" },
  heart: { label: "Kalp", icon: "❤️", bg: "bg-emerald-200", desc: "+2 Can iyileştir" },
  ulti: { label: "Ulti", icon: "🌟", bg: "bg-purple-200", desc: "2 Hasar (3+ gelirse Süper +7!)" },
};

const FACES: ArenaDieFace[] = ["sword", "sword", "shield", "lightning", "heart", "ulti"];

export interface ArenaFighter {
  heroId: HeroId;
  hp: number;
  maxHp: number;
  shield: number;
  damageDealt: number;
  alive: boolean;
  eliminatedAtRound: number;
}

export interface DiceArenaState {
  playerCount: number;
  fighters: ArenaFighter[];
  dice: ArenaDieFace[];
  held: boolean[];
  rollsLeft: number;
  turnIndex: number;
  round: number;
  phase: "hero_select" | "roll" | "turn_done" | "game_over";
  lastActionSummary: string | null;
}

export function createInitialDiceArenaState(playerCount: number): DiceArenaState {
  const defaultHeroes: HeroId[] = ["knight", "mage", "ninja", "robot"];
  const fighters: ArenaFighter[] = Array.from({ length: playerCount }, (_, idx) => {
    const hero = ARENA_HEROES.find((h) => h.id === defaultHeroes[idx])!;
    return {
      heroId: hero.id,
      hp: hero.maxHp,
      maxHp: hero.maxHp,
      shield: 2,
      damageDealt: 0,
      alive: true,
      eliminatedAtRound: 999,
    };
  });

  return {
    playerCount,
    fighters,
    dice: ["sword", "shield", "lightning", "heart", "ulti"],
    held: [false, false, false, false, false],
    rollsLeft: 3,
    turnIndex: 0,
    round: 1,
    phase: "hero_select",
    lastActionSummary: null,
  };
}

export function setFighterHero(
  state: DiceArenaState,
  playerIndex: number,
  heroId: HeroId
): DiceArenaState {
  const hero = ARENA_HEROES.find((h) => h.id === heroId)!;
  const fighters = state.fighters.map((f, idx) =>
    idx === playerIndex
      ? { ...f, heroId, hp: hero.maxHp, maxHp: hero.maxHp }
      : f
  );
  return { ...state, fighters };
}

export function rollArenaDice(state: DiceArenaState): DiceArenaState {
  if (state.phase !== "roll" || state.rollsLeft <= 0) return state;
  const isFirst = state.rollsLeft === 3;
  const dice = state.dice.map((d, idx) =>
    !isFirst && state.held[idx]
      ? d
      : FACES[Math.floor(Math.random() * FACES.length)]
  );
  return {
    ...state,
    dice,
    held: isFirst ? [false, false, false, false, false] : state.held,
    rollsLeft: state.rollsLeft - 1,
  };
}

export function resolveArenaAction(
  state: DiceArenaState,
  targetIndex: number
): DiceArenaState {
  const meIdx = state.turnIndex;
  const fighters = state.fighters.map((f) => ({ ...f }));
  const me = fighters[meIdx];
  const target = fighters[targetIndex];
  const hero = ARENA_HEROES.find((h) => h.id === me.heroId)!;

  const counts: Record<ArenaDieFace, number> = {
    sword: 0,
    shield: 0,
    lightning: 0,
    heart: 0,
    ulti: 0,
  };
  state.dice.forEach((d) => counts[d]++);

  // Kendi savunma ve şifası
  let gainShield = counts.shield * 2 + (me.heroId === "knight" ? counts.shield : 0);
  let gainHeal = counts.heart * 2;
  if (me.heroId === "robot") {
    gainShield += counts.heart;
    if (counts.heart >= 3) {
      gainHeal += 4;
      gainShield += 3;
    }
  }
  me.shield = Math.min(12, me.shield + gainShield);
  me.hp = Math.min(me.maxHp, me.hp + gainHeal);

  // Saldırı hesabı
  let normalDmg = counts.sword * 1 + counts.ulti * 2;
  let pierceDmg = counts.lightning * 1 + (me.heroId === "mage" ? counts.lightning : 0);

  if (me.heroId === "knight" && counts.sword >= 3) pierceDmg += 4;
  if (me.heroId === "ninja" && counts.sword >= 3) normalDmg += 2;
  if (counts.ulti >= 3) {
    if (me.heroId === "ninja") pierceDmg += 8;
    else normalDmg += 5;
  }

  // Hedefe normal + delici hasar uygula
  const absorbed = Math.min(target.shield, normalDmg);
  target.shield -= absorbed;
  const hpNormal = normalDmg - absorbed;
  const totalHpDmg = hpNormal + pierceDmg;
  target.hp = Math.max(0, target.hp - totalHpDmg);
  me.damageDealt += totalHpDmg + absorbed;

  if (target.hp === 0) {
    target.alive = false;
    target.eliminatedAtRound = state.round;
  }

  // Büyücü 3+ Yıldırım alan hasarı
  let aoeMsg = "";
  if (me.heroId === "mage" && counts.lightning >= 3) {
    aoeMsg = " + Tüm rakiplere 3 ⚡ alan şoku!";
    fighters.forEach((f, idx) => {
      if (idx !== meIdx && idx !== targetIndex && f.alive) {
        f.hp = Math.max(0, f.hp - 3);
        me.damageDealt += 3;
        if (f.hp === 0) {
          f.alive = false;
          f.eliminatedAtRound = state.round;
        }
      }
    });
  }

  const aliveCount = fighters.filter((f) => f.alive).length;
  const summary = `${hero.icon} ${totalHpDmg} Hasar (${absorbed} zırh kırdı), +${gainShield}🛡️, +${gainHeal}❤️${aoeMsg}`;

  return {
    ...state,
    fighters,
    phase: aliveCount <= 1 ? "game_over" : "turn_done",
    lastActionSummary: summary,
  };
}

export function advanceDiceArenaTurn(state: DiceArenaState): DiceArenaState {
  if (state.phase === "game_over") return state;
  for (let s = 1; s <= state.playerCount; s++) {
    const nextIdx = (state.turnIndex + s) % state.playerCount;
    if (state.fighters[nextIdx].alive) {
      return {
        ...state,
        turnIndex: nextIdx,
        round: nextIdx <= state.turnIndex ? state.round + 1 : state.round,
        rollsLeft: 3,
        held: [false, false, false, false, false],
        phase: "roll",
        lastActionSummary: null,
      };
    }
  }
  return { ...state, phase: "game_over" };
}

export function runDiceArenaBotStep(
  state: DiceArenaState,
  difficulty: BotDifficulty = "medium"
): {
  action: "roll" | "resolve";
  holdMask?: boolean[];
  targetIndex?: number;
} {
  const effDiff = getEffectiveBotDifficulty(difficulty);
  if (state.rollsLeft === 3) return { action: "roll" };

  if (state.rollsLeft > 0) {
    const me = state.fighters[state.turnIndex];
    if (effDiff === "easy" && state.rollsLeft === 1 && Math.random() < 0.65) {
      const aliveTargets = state.fighters
        .map((f, idx) => ({ f, idx }))
        .filter(({ f, idx }) => idx !== state.turnIndex && f.alive);
      const randTarget =
        aliveTargets[Math.floor(Math.random() * aliveTargets.length)];
      return {
        action: "resolve",
        targetIndex: randTarget?.idx ?? (state.turnIndex + 1) % state.playerCount,
      };
    }

    const holdMask = state.dice.map((d) => {
      if (difficulty === "hard") {
        if (d === "ulti") return true;
        if (d === "heart" && me.hp <= me.maxHp * 0.65) return true;
        if (d === "shield" && me.hp <= me.maxHp * 0.4) return true;
        if (d === "sword" || d === "lightning") return true;
        return false;
      }
      if (difficulty === "easy") {
        if (d === "ulti") return Math.random() < 0.7;
        if (d === "sword" || d === "shield") return Math.random() < 0.55;
        return Math.random() < 0.25;
      }
      if (d === "ulti" || d === "sword" || d === "lightning") return true;
      if (d === "heart" && me.hp < me.maxHp * 0.6) return true;
      return false;
    });
    if (holdMask.some((h) => !h)) {
      return { action: "roll", holdMask };
    }
  }

  const targets = state.fighters
    .map((f, idx) => ({ f, idx }))
    .filter(({ f, idx }) => idx !== state.turnIndex && f.alive)
    .sort((a, b) => a.f.hp - b.f.hp);

  const chosenTarget =
    difficulty === "easy" && targets.length > 1
      ? targets[Math.floor(Math.random() * targets.length)]
      : targets[0];

  return {
    action: "resolve",
    targetIndex: chosenTarget?.idx ?? (state.turnIndex + 1) % state.playerCount,
  };
}
