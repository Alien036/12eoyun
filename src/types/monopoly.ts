import type { PlayerDoc } from "@/lib/firestore";

export type MonopolyGameMode = "fast15" | "classic";

export type MonopolyColorGroup =
  | "brown"
  | "lightBlue"
  | "pink"
  | "orange"
  | "red"
  | "yellow"
  | "green"
  | "darkBlue";

export type MonopolyTileType =
  | "start"
  | "street"
  | "station"
  | "utility"
  | "tax"
  | "chance"
  | "community"
  | "jail"
  | "freeParking"
  | "goToJail";

export type MonopolyTokenKey =
  | "car"
  | "hat"
  | "ship"
  | "dog"
  | "boot"
  | "ring"
  | "crown"
  | "plane";

export interface MonopolyTokenOption {
  key: MonopolyTokenKey;
  label: string;
  emoji: string;
}

export interface MonopolyPlayerColorOption {
  key: string;
  name: string;
  hex: string;
  lightHex: string;
  darkHex: string;
  badgeClass: string;
  borderClass: string;
  textClass: string;
  bgSoftClass: string;
}

export interface MonopolyColorGroupMeta {
  group: MonopolyColorGroup;
  label: string;
  hex: string;
  textHex: string;
  tileIndices: number[];
  houseCost: number;
}

export interface MonopolyTile {
  index: number; // 0..39
  type: MonopolyTileType;
  name: string;
  shortName: string;
  colorGroup?: MonopolyColorGroup;
  colorHex?: string;
  price?: number;
  mortgageValue?: number;
  houseCost?: number;
  // [Arsa Kirası, 1 Ev, 2 Ev, 3 Ev, 4 Ev, Otel]
  rents?: [number, number, number, number, number, number];
  taxAmount?: number;
  icon: string;
  subtitle?: string;
}

export type MonopolyCardAction =
  | { kind: "money"; amount: number } // +kazan veya -öde
  | { kind: "moveTo"; tileIndex: number; collectPassStart: boolean }
  | { kind: "moveSteps"; steps: number } // örn. -3 kare geri git
  | { kind: "goToJail" }
  | { kind: "getOutOfJailFree" }
  | { kind: "repairs"; perHouse: number; perHotel: number }
  | { kind: "eachPlayer"; amountPerPlayer: number }; // + ise herkesten al, - ise herkese öde

export interface MonopolyDeckCard {
  id: string;
  deck: "chance" | "community";
  title: string;
  description: string;
  action: MonopolyCardAction;
}

export interface PropertyOwnership {
  tileIndex: number;
  ownerSlot: number | null; // null = sahipsiz
  houses: number; // 0..4 = ev sayısı, 5 = Otel
  mortgaged: boolean;
}

export interface MonopolyPlayerState {
  slotIndex: number; // 0..3
  playerDoc: PlayerDoc;
  isBot: boolean;
  tokenKey: MonopolyTokenKey;
  tokenEmoji: string;
  tokenLabel: string;
  colorKey: string;
  colorName: string;
  colorHex: string;
  cash: number;
  position: number; // 0..39
  inJail: boolean;
  jailTurns: number; // 0..3
  jailFreeCards: number;
  bankrupt: boolean;
  consecutiveDoubles: number;
}

export interface MonopolyAuctionState {
  tileIndex: number;
  currentBid: number;
  highestBidderSlot: number | null;
  activeBidderSlot: number;
  passedSlots: number[];
}

export interface MonopolyTradeOffer {
  fromSlot: number;
  toSlot: number;
  offeredTileIndices: number[];
  requestedTileIndices: number[];
  offeredCash: number;
  requestedCash: number;
  status: "editing" | "awaiting_response";
}

export type MonopolyTurnPhase =
  | "setup_tokens"
  | "pre_roll"
  | "rolling"
  | "moving"
  | "buy_or_auction"
  | "auction"
  | "card_modal"
  | "debt_crisis"
  | "post_roll"
  | "game_over";

export interface MonopolyLogEntry {
  id: string;
  turn: number;
  text: string;
  tone: "info" | "buy" | "rent" | "card" | "jail" | "trade" | "danger" | "win";
}

export interface MonopolyPendingDebt {
  debtorSlot: number;
  creditorSlot: number | null; // null = Banka / Vergi
  amount: number;
  reason: string;
}
