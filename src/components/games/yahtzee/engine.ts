import { pickScoredCandidate, type BotDifficulty } from "@/lib/aiDifficulty";

export type YahtzeeCategory =
  | "ones"
  | "twos"
  | "threes"
  | "fours"
  | "fives"
  | "sixes"
  | "threeKind"
  | "fourKind"
  | "fullHouse"
  | "smallStraight"
  | "largeStraight"
  | "yahtzee"
  | "chance";

export const YAHTZEE_CATEGORIES: {
  key: YahtzeeCategory;
  label: string;
  section: "upper" | "lower";
  hint: string;
}[] = [
  { key: "ones", label: "1'ler", section: "upper", hint: "1'lerin toplamı" },
  { key: "twos", label: "2'ler", section: "upper", hint: "2'lerin toplamı" },
  { key: "threes", label: "3'ler", section: "upper", hint: "3'lerin toplamı" },
  { key: "fours", label: "4'ler", section: "upper", hint: "4'lerin toplamı" },
  { key: "fives", label: "5'ler", section: "upper", hint: "5'lerin toplamı" },
  { key: "sixes", label: "6'lar", section: "upper", hint: "6'ların toplamı" },
  { key: "threeKind", label: "Üçlü", section: "lower", hint: "3+ aynı → tüm zarlar" },
  { key: "fourKind", label: "Dörtlü", section: "lower", hint: "4+ aynı → tüm zarlar" },
  { key: "fullHouse", label: "Full House", section: "lower", hint: "3+2 aynı → 25 P" },
  { key: "smallStraight", label: "Küçük Sıralı", section: "lower", hint: "4 ardışık → 30 P" },
  { key: "largeStraight", label: "Büyük Sıralı", section: "lower", hint: "5 ardışık → 40 P" },
  { key: "yahtzee", label: "Yahtzee!", section: "lower", hint: "5'i aynı → 50 P" },
  { key: "chance", label: "Şans", section: "lower", hint: "Tüm zarların toplamı" },
];

export type YahtzeeCard = Partial<Record<YahtzeeCategory, number>>;

export interface YahtzeeState {
  playerCount: number;
  cards: YahtzeeCard[];
  dice: number[];
  held: boolean[];
  rollsLeft: number;
  turnIndex: number;
  round: number; // 1..13
  phase: "roll" | "turn_done" | "game_over";
  lastScoredText: string | null;
}

export function createInitialYahtzeeState(playerCount: number): YahtzeeState {
  return {
    playerCount,
    cards: Array.from({ length: playerCount }, () => ({})),
    dice: [1, 2, 3, 4, 5],
    held: [false, false, false, false, false],
    rollsLeft: 3,
    turnIndex: 0,
    round: 1,
    phase: "roll",
    lastScoredText: null,
  };
}

export function scoreYahtzeeCategory(
  dice: number[],
  category: YahtzeeCategory
): number {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  let sum = 0;
  for (const d of dice) {
    counts[d]++;
    sum += d;
  }

  switch (category) {
    case "ones":
      return counts[1] * 1;
    case "twos":
      return counts[2] * 2;
    case "threes":
      return counts[3] * 3;
    case "fours":
      return counts[4] * 4;
    case "fives":
      return counts[5] * 5;
    case "sixes":
      return counts[6] * 6;
    case "threeKind":
      return counts.some((c) => c >= 3) ? sum : 0;
    case "fourKind":
      return counts.some((c) => c >= 4) ? sum : 0;
    case "fullHouse": {
      const has3 = counts.some((c) => c === 3);
      const has2 = counts.some((c) => c === 2);
      const has5 = counts.some((c) => c === 5);
      return (has3 && has2) || has5 ? 25 : 0;
    }
    case "smallStraight": {
      const s = new Set(dice);
      const has =
        (s.has(1) && s.has(2) && s.has(3) && s.has(4)) ||
        (s.has(2) && s.has(3) && s.has(4) && s.has(5)) ||
        (s.has(3) && s.has(4) && s.has(5) && s.has(6));
      return has ? 30 : 0;
    }
    case "largeStraight": {
      const s = new Set(dice);
      const has =
        (s.has(1) && s.has(2) && s.has(3) && s.has(4) && s.has(5)) ||
        (s.has(2) && s.has(3) && s.has(4) && s.has(5) && s.has(6));
      return has ? 40 : 0;
    }
    case "yahtzee":
      return counts.some((c) => c === 5) ? 50 : 0;
    case "chance":
      return sum;
  }
}

export function getYahtzeeTotals(card: YahtzeeCard): {
  upperSum: number;
  upperBonus: number;
  lowerSum: number;
  total: number;
} {
  const upperKeys: YahtzeeCategory[] = [
    "ones",
    "twos",
    "threes",
    "fours",
    "fives",
    "sixes",
  ];
  const lowerKeys: YahtzeeCategory[] = [
    "threeKind",
    "fourKind",
    "fullHouse",
    "smallStraight",
    "largeStraight",
    "yahtzee",
    "chance",
  ];

  const upperSum = upperKeys.reduce((acc, k) => acc + (card[k] ?? 0), 0);
  const upperBonus = upperSum >= 63 ? 35 : 0;
  const lowerSum = lowerKeys.reduce((acc, k) => acc + (card[k] ?? 0), 0);

  return {
    upperSum,
    upperBonus,
    lowerSum,
    total: upperSum + upperBonus + lowerSum,
  };
}

export function rollYahtzeeDice(state: YahtzeeState): YahtzeeState {
  if (state.phase !== "roll" || state.rollsLeft <= 0) return state;
  const isFirst = state.rollsLeft === 3;
  const dice = state.dice.map((d, idx) =>
    !isFirst && state.held[idx] ? d : Math.floor(Math.random() * 6) + 1
  );
  return {
    ...state,
    dice,
    held: isFirst ? [false, false, false, false, false] : state.held,
    rollsLeft: state.rollsLeft - 1,
  };
}

export function applyYahtzeeScore(
  state: YahtzeeState,
  category: YahtzeeCategory
): YahtzeeState {
  if (state.phase !== "roll" || state.rollsLeft === 3) return state;
  const card = state.cards[state.turnIndex];
  if (card[category] !== undefined) return state;

  const pts = scoreYahtzeeCategory(state.dice, category);
  const cards = state.cards.map((c, idx) =>
    idx === state.turnIndex ? { ...c, [category]: pts } : c
  );

  const label =
    YAHTZEE_CATEGORIES.find((x) => x.key === category)?.label ?? category;

  return {
    ...state,
    cards,
    phase: "turn_done",
    lastScoredText: `${label} hanesine +${pts} Puan yazıldı!`,
  };
}

export function advanceYahtzeeTurn(state: YahtzeeState): YahtzeeState {
  const nextIdx = (state.turnIndex + 1) % state.playerCount;
  const nextRound = nextIdx === 0 ? state.round + 1 : state.round;
  if (nextRound > 13) {
    return { ...state, phase: "game_over" };
  }
  return {
    ...state,
    turnIndex: nextIdx,
    round: nextRound,
    rollsLeft: 3,
    held: [false, false, false, false, false],
    phase: "roll",
    lastScoredText: null,
  };
}

export function chooseYahtzeeBotDecision(
  state: YahtzeeState,
  difficulty: BotDifficulty = "medium"
): {
  action: "roll" | "score";
  holdMask?: boolean[];
  category?: YahtzeeCategory;
} {
  if (state.rollsLeft === 3) return { action: "roll" };

  const card = state.cards[state.turnIndex];
  const openCats = YAHTZEE_CATEGORIES.filter((c) => card[c.key] === undefined);

  const scoredCats = openCats.map((c) => ({
    item: c.key,
    score: scoreYahtzeeCategory(state.dice, c.key),
  }));
  const topScore = Math.max(...scoredCats.map((s) => s.score));
  const stopThreshold = difficulty === "hard" ? 35 : difficulty === "easy" ? 18 : 30;

  if (state.rollsLeft === 0 || topScore >= stopThreshold) {
    const chosenCat =
      pickScoredCandidate(scoredCats, difficulty) ?? openCats[0].key;
    return { action: "score", category: chosenCat };
  }

  // En sık gelen rakamı kilitle ve tekrar at
  const counts = [0, 0, 0, 0, 0, 0, 0];
  state.dice.forEach((d) => counts[d]++);
  let favFace = 6;
  let favCount = 0;
  for (let f = 6; f >= 1; f--) {
    if (counts[f] > favCount) {
      favCount = counts[f];
      favFace = f;
    }
  }
  const holdMask = state.dice.map((d) =>
    difficulty === "easy" ? d === favFace && Math.random() < 0.7 : d === favFace
  );
  return { action: "roll", holdMask };
}
