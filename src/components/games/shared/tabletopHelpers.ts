import type {
  MultiplayerFinalStanding,
  MultiplayerGameKey,
  MultiplayerSeat,
  MultiplayerStandingInput,
} from "@/lib/firestore";
import { recordMultiplayerMatchResult } from "@/lib/firestore";

export interface TabletopPalette {
  name: string;
  bg: string;
  softBg: string;
  border: string;
  text: string;
  hex: string;
  lightHex: string;
  ring: string;
}

export const TABLETOP_PALETTES: TabletopPalette[] = [
  {
    name: "Mavi",
    bg: "bg-sky-500",
    softBg: "bg-sky-50",
    border: "border-sky-600",
    text: "text-sky-900",
    hex: "#0ea5e9",
    lightHex: "#e0f2fe",
    ring: "ring-sky-400",
  },
  {
    name: "Kırmızı",
    bg: "bg-rose-500",
    softBg: "bg-rose-50",
    border: "border-rose-600",
    text: "text-rose-900",
    hex: "#f43f5e",
    lightHex: "#ffe4e6",
    ring: "ring-rose-400",
  },
  {
    name: "Yeşil",
    bg: "bg-emerald-500",
    softBg: "bg-emerald-50",
    border: "border-emerald-600",
    text: "text-emerald-900",
    hex: "#10b981",
    lightHex: "#d1fae5",
    ring: "ring-emerald-400",
  },
  {
    name: "Sarı",
    bg: "bg-amber-400",
    softBg: "bg-amber-50",
    border: "border-amber-600",
    text: "text-amber-950",
    hex: "#f59e0b",
    lightHex: "#fef3c7",
    ring: "ring-amber-400",
  },
];

export function normalizeScoresTo10000(
  rawValues: number[],
  ranks: number[]
): number[] {
  const maxVal = Math.max(1, ...rawValues);
  return rawValues.map((v, idx) => {
    const rank = ranks[idx] ?? rawValues.length;
    const rankBonus =
      rank === 1 ? 6500 : rank === 2 ? 4200 : rank === 3 ? 2800 : 1800;
    const ratioPart = Math.round((Math.max(0, v) / maxVal) * 3200);
    return Math.min(10000, Math.max(400, rankBonus + ratioPart));
  });
}

export async function finalizeTabletopMatch(params: {
  game: MultiplayerGameKey;
  seats: MultiplayerSeat[];
  rawScores: number[];
  statSummaries?: string[];
  modeLabel?: string;
  customFeedMessage?: string;
}): Promise<MultiplayerFinalStanding[]> {
  const indexed = params.seats.map((seat, idx) => ({
    seat,
    idx,
    raw: params.rawScores[idx] ?? 0,
  }));
  indexed.sort((a, b) => b.raw - a.raw);

  const ranks: number[] = new Array(params.seats.length).fill(params.seats.length);
  indexed.forEach((item, pos) => {
    if (pos > 0 && item.raw === indexed[pos - 1].raw) {
      ranks[item.idx] = ranks[indexed[pos - 1].idx];
    } else {
      ranks[item.idx] = pos + 1;
    }
  });

  const normalized = normalizeScoresTo10000(params.rawScores, ranks);

  const standings: MultiplayerStandingInput[] = params.seats.map((seat, idx) => ({
    slotIndex: seat.slotIndex,
    player: seat.player,
    isBot: seat.isBot,
    rank: ranks[idx],
    actionScore: Math.max(0, Math.round(params.rawScores[idx] ?? 0)),
    customFinalScore: normalized[idx],
    statSummary: params.statSummaries?.[idx],
  }));

  return recordMultiplayerMatchResult({
    game: params.game,
    standings,
    modeLabel: params.modeLabel,
    customFeedMessage: params.customFeedMessage,
  });
}
