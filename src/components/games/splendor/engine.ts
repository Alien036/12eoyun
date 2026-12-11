import { pickScoredCandidate, type BotDifficulty } from "@/lib/aiDifficulty";

export type GemColor =
  | "emerald"
  | "sapphire"
  | "ruby"
  | "diamond"
  | "onyx";

export type TokenType = GemColor | "gold";

export const GEM_COLORS: GemColor[] = [
  "emerald",
  "sapphire",
  "ruby",
  "diamond",
  "onyx",
];

export const GEM_META: Record<
  TokenType,
  { label: string; icon: string; bg: string; text: string; border: string }
> = {
  emerald: {
    label: "Zümrüt",
    icon: "💚",
    bg: "bg-emerald-500",
    text: "text-emerald-950",
    border: "border-emerald-800",
  },
  sapphire: {
    label: "Safir",
    icon: "💙",
    bg: "bg-sky-500",
    text: "text-sky-950",
    border: "border-sky-800",
  },
  ruby: {
    label: "Yakut",
    icon: "❤️",
    bg: "bg-rose-500",
    text: "text-rose-950",
    border: "border-rose-800",
  },
  diamond: {
    label: "Elmas",
    icon: "🤍",
    bg: "bg-slate-100",
    text: "text-slate-900",
    border: "border-slate-500",
  },
  onyx: {
    label: "Oniks",
    icon: "🖤",
    bg: "bg-slate-800",
    text: "text-white",
    border: "border-slate-950",
  },
  gold: {
    label: "Altın",
    icon: "🟡",
    bg: "bg-amber-400",
    text: "text-amber-950",
    border: "border-amber-700",
  },
};

export type GemCost = Partial<Record<GemColor, number>>;

export interface DevCard {
  id: string;
  tier: 1 | 2 | 3;
  bonus: GemColor;
  points: number;
  cost: GemCost;
}

export interface NobleTile {
  id: string;
  name: string;
  points: number;
  req: GemCost;
}

export interface SplendorPlayer {
  tokens: Record<TokenType, number>;
  bonuses: Record<GemColor, number>;
  reserved: DevCard[];
  nobles: NobleTile[];
  points: number;
  cardsOwned: number;
}

export interface SplendorState {
  playerCount: number;
  turnIndex: number;
  round: number;
  bank: Record<TokenType, number>;
  decks: { 1: DevCard[]; 2: DevCard[]; 3: DevCard[] };
  market: { 1: (DevCard | null)[]; 2: (DevCard | null)[]; 3: (DevCard | null)[] };
  nobles: NobleTile[];
  players: SplendorPlayer[];
  finalRoundTriggered: boolean;
  phase: "action" | "turn_done" | "game_over";
}

function shuffle<T>(arr: T[]): T[] {
  const c = [...arr];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
}

function buildDeck(tier: 1 | 2 | 3): DevCard[] {
  const cards: DevCard[] = [];
  let idx = 0;
  for (const bonus of GEM_COLORS) {
    const bIdx = GEM_COLORS.indexOf(bonus);
    const others = [1, 2, 3, 4].map((o) => GEM_COLORS[(bIdx + o) % 5]);
    if (tier === 1) {
      const patterns: { pts: number; cost: GemCost }[] = [
        { pts: 0, cost: { [others[0]]: 1, [others[1]]: 1, [others[2]]: 1, [others[3]]: 1 } },
        { pts: 0, cost: { [others[0]]: 2, [others[1]]: 1 } },
        { pts: 0, cost: { [others[2]]: 2, [others[3]]: 2 } },
        { pts: 0, cost: { [others[0]]: 3 } },
        { pts: 0, cost: { [others[1]]: 2, [others[2]]: 1, [others[3]]: 1 } },
        { pts: 1, cost: { [others[3]]: 4 } },
      ];
      patterns.forEach((p) => {
        cards.push({ id: `t1_${idx++}`, tier: 1, bonus, points: p.pts, cost: p.cost });
      });
    } else if (tier === 2) {
      const patterns: { pts: number; cost: GemCost }[] = [
        { pts: 1, cost: { [others[0]]: 3, [others[1]]: 2, [others[2]]: 2 } },
        { pts: 2, cost: { [others[1]]: 5 } },
        { pts: 2, cost: { [others[2]]: 5, [others[3]]: 3 } },
        { pts: 3, cost: { [bonus]: 6 } },
      ];
      patterns.forEach((p) => {
        cards.push({ id: `t2_${idx++}`, tier: 2, bonus, points: p.pts, cost: p.cost });
      });
    } else {
      const patterns: { pts: number; cost: GemCost }[] = [
        { pts: 3, cost: { [others[0]]: 3, [others[1]]: 3, [others[2]]: 5, [others[3]]: 3 } },
        { pts: 4, cost: { [others[0]]: 7 } },
        { pts: 5, cost: { [others[1]]: 7, [bonus]: 3 } },
      ];
      patterns.forEach((p) => {
        cards.push({ id: `t3_${idx++}`, tier: 3, bonus, points: p.pts, cost: p.cost });
      });
    }
  }
  return shuffle(cards);
}

const ALL_NOBLES: NobleTile[] = [
  { id: "n1", name: "Kraliyet Ustası", points: 3, req: { emerald: 3, sapphire: 3, ruby: 3 } },
  { id: "n2", name: "Elmas Kontesi", points: 3, req: { diamond: 4, onyx: 4 } },
  { id: "n3", name: "Yakut Dükü", points: 3, req: { ruby: 4, emerald: 4 } },
  { id: "n4", name: "Gece Lordu", points: 3, req: { onyx: 3, ruby: 3, diamond: 3 } },
  { id: "n5", name: "Safir Mimarı", points: 3, req: { sapphire: 4, diamond: 4 } },
];

export function createInitialSplendorState(playerCount: number): SplendorState {
  const gemAmt = playerCount === 2 ? 4 : playerCount === 3 ? 5 : 7;
  const d1 = buildDeck(1);
  const d2 = buildDeck(2);
  const d3 = buildDeck(3);

  const market = {
    1: d1.splice(0, 4),
    2: d2.splice(0, 4),
    3: d3.splice(0, 4),
  };

  return {
    playerCount,
    turnIndex: 0,
    round: 1,
    bank: {
      emerald: gemAmt,
      sapphire: gemAmt,
      ruby: gemAmt,
      diamond: gemAmt,
      onyx: gemAmt,
      gold: 5,
    },
    decks: { 1: d1, 2: d2, 3: d3 },
    market,
    nobles: shuffle(ALL_NOBLES).slice(0, playerCount + 1),
    players: Array.from({ length: playerCount }, () => ({
      tokens: { emerald: 0, sapphire: 0, ruby: 0, diamond: 0, onyx: 0, gold: 0 },
      bonuses: { emerald: 0, sapphire: 0, ruby: 0, diamond: 0, onyx: 0 },
      reserved: [],
      nobles: [],
      points: 0,
      cardsOwned: 0,
    })),
    finalRoundTriggered: false,
    phase: "action",
  };
}

export function totalTokens(tokens: Record<TokenType, number>): number {
  return (
    tokens.emerald +
    tokens.sapphire +
    tokens.ruby +
    tokens.diamond +
    tokens.onyx +
    tokens.gold
  );
}

export function canAffordCard(player: SplendorPlayer, card: DevCard): boolean {
  let goldNeeded = 0;
  for (const c of GEM_COLORS) {
    const cost = Math.max(0, (card.cost[c] ?? 0) - player.bonuses[c]);
    if (player.tokens[c] < cost) {
      goldNeeded += cost - player.tokens[c];
    }
  }
  return goldNeeded <= player.tokens.gold;
}

export function applyTakeGems(
  state: SplendorState,
  gems: GemColor[]
): SplendorState {
  const bank = { ...state.bank };
  const players = state.players.map((p) => ({
    ...p,
    tokens: { ...p.tokens },
    bonuses: { ...p.bonuses },
  }));
  const me = players[state.turnIndex];

  for (const g of gems) {
    if (bank[g] > 0 && totalTokens(me.tokens) < 10) {
      bank[g] -= 1;
      me.tokens[g] += 1;
    }
  }

  return {
    ...state,
    bank,
    players,
    phase: "turn_done",
  };
}

function checkNoblesAndTrigger(
  state: SplendorState,
  players: SplendorPlayer[],
  nobles: NobleTile[],
  turnIndex: number
): { players: SplendorPlayer[]; nobles: NobleTile[]; triggered: boolean; gainedNoble: NobleTile | null } {
  const me = players[turnIndex];
  let gainedNoble: NobleTile | null = null;
  const remainingNobles: NobleTile[] = [];

  for (const n of nobles) {
    if (!gainedNoble) {
      const qualifies = GEM_COLORS.every(
        (c) => me.bonuses[c] >= (n.req[c] ?? 0)
      );
      if (qualifies) {
        gainedNoble = n;
        me.nobles = [...me.nobles, n];
        me.points += n.points;
        continue;
      }
    }
    remainingNobles.push(n);
  }

  const triggered = state.finalRoundTriggered || me.points >= 15;
  return { players, nobles: remainingNobles, triggered, gainedNoble };
}

export function applyBuyCard(
  state: SplendorState,
  source: "market" | "reserved",
  tier: 1 | 2 | 3,
  index: number
): { nextState: SplendorState; boughtCard: DevCard | null; gainedNoble: NobleTile | null } {
  const players = state.players.map((p) => ({
    ...p,
    tokens: { ...p.tokens },
    bonuses: { ...p.bonuses },
    reserved: [...p.reserved],
    nobles: [...p.nobles],
  }));
  const me = players[state.turnIndex];
  const bank = { ...state.bank };
  const decks = {
    1: [...state.decks[1]],
    2: [...state.decks[2]],
    3: [...state.decks[3]],
  };
  const market = {
    1: [...state.market[1]],
    2: [...state.market[2]],
    3: [...state.market[3]],
  };

  const card =
    source === "market" ? market[tier][index] : me.reserved[index];
  if (!card || !canAffordCard(me, card)) {
    return { nextState: state, boughtCard: null, gainedNoble: null };
  }

  // Maliyet öde
  for (const c of GEM_COLORS) {
    const need = Math.max(0, (card.cost[c] ?? 0) - me.bonuses[c]);
    const payGem = Math.min(me.tokens[c], need);
    const payGold = need - payGem;
    me.tokens[c] -= payGem;
    bank[c] += payGem;
    if (payGold > 0) {
      me.tokens.gold -= payGold;
      bank.gold += payGold;
    }
  }

  me.bonuses[card.bonus] += 1;
  me.points += card.points;
  me.cardsOwned += 1;

  if (source === "market") {
    market[tier][index] = decks[tier].shift() ?? null;
  } else {
    me.reserved.splice(index, 1);
  }

  const checked = checkNoblesAndTrigger(
    state,
    players,
    state.nobles,
    state.turnIndex
  );

  return {
    nextState: {
      ...state,
      bank,
      decks,
      market,
      nobles: checked.nobles,
      players: checked.players,
      finalRoundTriggered: checked.triggered,
      phase: "turn_done",
    },
    boughtCard: card,
    gainedNoble: checked.gainedNoble,
  };
}

export function applyReserveCard(
  state: SplendorState,
  tier: 1 | 2 | 3,
  index: number
): SplendorState {
  const players = state.players.map((p) => ({
    ...p,
    tokens: { ...p.tokens },
    bonuses: { ...p.bonuses },
    reserved: [...p.reserved],
    nobles: [...p.nobles],
  }));
  const me = players[state.turnIndex];
  const card = state.market[tier][index];
  if (!card || me.reserved.length >= 3) return state;

  const bank = { ...state.bank };
  const decks = {
    1: [...state.decks[1]],
    2: [...state.decks[2]],
    3: [...state.decks[3]],
  };
  const market = {
    1: [...state.market[1]],
    2: [...state.market[2]],
    3: [...state.market[3]],
  };

  me.reserved.push(card);
  market[tier][index] = decks[tier].shift() ?? null;
  if (bank.gold > 0 && totalTokens(me.tokens) < 10) {
    bank.gold -= 1;
    me.tokens.gold += 1;
  }

  return {
    ...state,
    bank,
    decks,
    market,
    players,
    phase: "turn_done",
  };
}

export function advanceSplendorTurn(state: SplendorState): SplendorState {
  if (state.phase === "game_over") return state;
  const nextIdx = (state.turnIndex + 1) % state.playerCount;
  const wrapped = nextIdx === 0;
  if (wrapped && state.finalRoundTriggered) {
    return { ...state, phase: "game_over" };
  }
  return {
    ...state,
    turnIndex: nextIdx,
    round: wrapped ? state.round + 1 : state.round,
    phase: "action",
  };
}

export function runSplendorBotAction(
  state: SplendorState,
  difficulty: BotDifficulty = "medium"
): {
  nextState: SplendorState;
  description: string;
} {
  const me = state.players[state.turnIndex];

  // 1. Satın alınabilecek kartları zorluk seviyesine göre değerlendir
  type BuyOption = {
    source: "market" | "reserved";
    tier: 1 | 2 | 3;
    idx: number;
  };
  const buyOptions: { item: BuyOption; score: number }[] = [];

  me.reserved.forEach((c, idx) => {
    if (canAffordCard(me, c)) {
      buyOptions.push({
        item: { source: "reserved", tier: c.tier, idx },
        score: c.points * 12 + 5,
      });
    }
  });

  ([3, 2, 1] as const).forEach((tier) => {
    state.market[tier].forEach((c, idx) => {
      if (c && canAffordCard(me, c)) {
        const sc =
          c.points * (difficulty === "hard" ? 14 : 10) +
          (tier === 1 ? 5 : 3);
        buyOptions.push({
          item: { source: "market", tier, idx },
          score: sc,
        });
      }
    });
  });

  const pickedBuy = pickScoredCandidate(buyOptions, difficulty);
  if (pickedBuy !== null && (difficulty !== "easy" || Math.random() < 0.78)) {
    const res = applyBuyCard(state, pickedBuy.source, pickedBuy.tier, pickedBuy.idx);
    const pts = res.boughtCard?.points ?? 0;
    return {
      nextState: res.nextState,
      description: `💎 ${GEM_META[res.boughtCard!.bonus].label} kartı satın aldı (${pts} Prestij)!`,
    };
  }

  // 2. Alınabilecek taş yoksa zorluk seviyesine göre taş topla
  const missingNeed = new Map<GemColor, number>();
  const targetTiers: (1 | 2 | 3)[] = difficulty === "hard" ? [1, 2, 3] : [1, 2];
  targetTiers.forEach((tier) => {
    state.market[tier].forEach((c) => {
      if (!c) return;
      const weight = difficulty === "hard" ? 1 + c.points : 1;
      GEM_COLORS.forEach((g) => {
        const diff = Math.max(0, (c.cost[g] ?? 0) - me.bonuses[g] - me.tokens[g]);
        missingNeed.set(g, (missingNeed.get(g) ?? 0) + (diff > 0 ? weight : 0));
      });
    });
  });

  const avail = GEM_COLORS.filter((g) => state.bank[g] > 0).sort((a, b) =>
    difficulty === "easy"
      ? Math.random() - 0.5
      : (missingNeed.get(b) ?? 0) - (missingNeed.get(a) ?? 0)
  );
  const space = Math.max(0, 10 - totalTokens(me.tokens));
  if (avail.length > 0 && space > 0) {
    const pick = avail.slice(0, Math.min(3, space));
    const next = applyTakeGems(state, pick);
    return {
      nextState: next,
      description: `🪨 ${pick.map((g) => GEM_META[g].icon).join(" ")} mücevher taşları aldı.`,
    };
  }

  // 3. Rezerve et
  if (me.reserved.length < 3) {
    for (const tier of [2, 1, 3] as const) {
      const idx = state.market[tier].findIndex(Boolean);
      if (idx >= 0) {
        return {
          nextState: applyReserveCard(state, tier, idx),
          description: `📌 Seviye ${tier} bir kartı Altın ile rezerve etti.`,
        };
      }
    }
  }

  return {
    nextState: { ...state, phase: "turn_done" },
    description: `⏭️ Hamle yapmadan sırasını tamamladı.`,
  };
}
