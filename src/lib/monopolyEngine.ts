import {
  ALL_COLOR_GROUPS,
  CHANCE_CARDS,
  COLOR_GROUP_META,
  COMMUNITY_CARDS,
  MONOPOLY_BOARD_TILES,
  MONOPOLY_PLAYER_COLORS,
  MONOPOLY_TOKENS,
  STATION_TILE_INDICES,
  UTILITY_TILE_INDICES,
} from "@/data/monopolyBoard";
import type { MultiplayerSeat } from "@/lib/firestore";
import type {
  MonopolyColorGroup,
  MonopolyDeckCard,
  MonopolyGameMode,
  MonopolyPlayerState,
  MonopolyTile,
  MonopolyTokenKey,
  MonopolyTradeOffer,
  PropertyOwnership,
} from "@/types/monopoly";

export function isBuyableTile(tile: MonopolyTile): boolean {
  return (
    tile.type === "street" ||
    tile.type === "station" ||
    tile.type === "utility"
  );
}

export function createInitialOwnershipMap(): Record<number, PropertyOwnership> {
  const map: Record<number, PropertyOwnership> = {};
  for (const tile of MONOPOLY_BOARD_TILES) {
    if (isBuyableTile(tile)) {
      map[tile.index] = {
        tileIndex: tile.index,
        ownerSlot: null,
        houses: 0,
        mortgaged: false,
      };
    }
  }
  return map;
}

export function shuffleDeck<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function createShuffledDecks(): {
  chanceDeck: MonopolyDeckCard[];
  communityDeck: MonopolyDeckCard[];
} {
  return {
    chanceDeck: shuffleDeck(CHANCE_CARDS),
    communityDeck: shuffleDeck(COMMUNITY_CARDS),
  };
}

export function createInitialPlayers(
  seats: MultiplayerSeat[],
  mode: MonopolyGameMode,
  customTokens?: Record<number, MonopolyTokenKey>,
  customColorKeys?: Record<number, string>
): MonopolyPlayerState[] {
  const startingCash = mode === "fast15" ? 1000 : 1500;
  return seats.map((seat, idx) => {
    const tokenKey =
      customTokens?.[seat.slotIndex] ??
      MONOPOLY_TOKENS[idx % MONOPOLY_TOKENS.length].key;
    const tokenMeta =
      MONOPOLY_TOKENS.find((t) => t.key === tokenKey) ?? MONOPOLY_TOKENS[0];

    const colorKey =
      customColorKeys?.[seat.slotIndex] ??
      MONOPOLY_PLAYER_COLORS[idx % MONOPOLY_PLAYER_COLORS.length].key;
    const colorMeta =
      MONOPOLY_PLAYER_COLORS.find((c) => c.key === colorKey) ??
      MONOPOLY_PLAYER_COLORS[0];

    return {
      slotIndex: seat.slotIndex,
      playerDoc: seat.player,
      isBot: Boolean(seat.isBot || seat.player.isBot),
      tokenKey: tokenMeta.key,
      tokenEmoji: tokenMeta.emoji,
      tokenLabel: tokenMeta.label,
      colorKey: colorMeta.key,
      colorName: colorMeta.name,
      colorHex: colorMeta.hex,
      cash: startingCash,
      position: 0,
      inJail: false,
      jailTurns: 0,
      jailFreeCards: 0,
      bankrupt: false,
      consecutiveDoubles: 0,
    };
  });
}

// Hızlı Teneffüs Modu: Her oyuncuya başlangıçta rastgele 3'er mülk dağıtılır
export function distributeFastModeProperties(
  ownerships: Record<number, PropertyOwnership>,
  players: MonopolyPlayerState[]
): Record<number, PropertyOwnership> {
  const next: Record<number, PropertyOwnership> = {};
  for (const [k, v] of Object.entries(ownerships)) {
    next[Number(k)] = { ...v };
  }

  // Çok pahalı olmayan dengeli caddeler ve istasyonlar arasından karıştırarak 3'er adet dağıt
  const eligibleIndices = MONOPOLY_BOARD_TILES.filter(
    (t) =>
      (t.type === "street" || t.type === "station" || t.type === "utility") &&
      (t.price ?? 0) <= 320
  ).map((t) => t.index);

  const shuffled = shuffleDeck(eligibleIndices);
  let cursor = 0;
  for (let round = 0; round < 3; round++) {
    for (const p of players) {
      if (cursor < shuffled.length) {
        const tIdx = shuffled[cursor++];
        next[tIdx] = {
          tileIndex: tIdx,
          ownerSlot: p.slotIndex,
          houses: 0,
          mortgaged: false,
        };
      }
    }
  }
  return next;
}

export function hasFullColorGroup(
  ownerships: Record<number, PropertyOwnership>,
  ownerSlot: number,
  colorGroup: MonopolyColorGroup,
  requireUnmortgaged: boolean = false
): boolean {
  const meta = COLOR_GROUP_META[colorGroup];
  if (!meta) return false;
  return meta.tileIndices.every((idx) => {
    const own = ownerships[idx];
    if (!own || own.ownerSlot !== ownerSlot) return false;
    if (requireUnmortgaged && own.mortgaged) return false;
    return true;
  });
}

export function getPlayerCompletedColorGroups(
  ownerships: Record<number, PropertyOwnership>,
  ownerSlot: number
): MonopolyColorGroup[] {
  return ALL_COLOR_GROUPS.filter((g) =>
    hasFullColorGroup(ownerships, ownerSlot, g, false)
  );
}

export function getPlayerOwnedTileIndices(
  ownerships: Record<number, PropertyOwnership>,
  ownerSlot: number
): number[] {
  return Object.values(ownerships)
    .filter((o) => o.ownerSlot === ownerSlot)
    .map((o) => o.tileIndex)
    .sort((a, b) => a - b);
}

export function calculateRent(
  tileIndex: number,
  ownerships: Record<number, PropertyOwnership>,
  diceTotal: number
): number {
  const tile = MONOPOLY_BOARD_TILES[tileIndex];
  const own = ownerships[tileIndex];
  if (!tile || !own || own.ownerSlot === null || own.mortgaged) {
    return 0;
  }

  if (tile.type === "street" && tile.rents) {
    if (own.houses > 0) {
      return tile.rents[Math.min(5, own.houses)];
    }
    if (
      tile.colorGroup &&
      hasFullColorGroup(ownerships, own.ownerSlot, tile.colorGroup, true)
    ) {
      return tile.rents[0] * 2;
    }
    return tile.rents[0];
  }

  if (tile.type === "station") {
    const count = STATION_TILE_INDICES.filter((idx) => {
      const stOwn = ownerships[idx];
      return (
        stOwn && stOwn.ownerSlot === own.ownerSlot && !stOwn.mortgaged
      );
    }).length;
    const table = [0, 25, 50, 100, 200];
    return table[Math.min(4, Math.max(1, count))];
  }

  if (tile.type === "utility") {
    const count = UTILITY_TILE_INDICES.filter((idx) => {
      const utOwn = ownerships[idx];
      return (
        utOwn && utOwn.ownerSlot === own.ownerSlot && !utOwn.mortgaged
      );
    }).length;
    const mult = count >= 2 ? 10 : 4;
    return Math.max(2, diceTotal) * mult;
  }

  return 0;
}

// Eşit dağılım kuralıyla ev/otel kurma kontrolü
export function canBuildHouseOnTile(
  tileIndex: number,
  player: MonopolyPlayerState,
  ownerships: Record<number, PropertyOwnership>
): { ok: boolean; reason?: string; cost: number } {
  const tile = MONOPOLY_BOARD_TILES[tileIndex];
  const own = ownerships[tileIndex];
  if (!tile || tile.type !== "street" || !tile.colorGroup || !own) {
    return { ok: false, reason: "Bu kareye ev kurulamaz.", cost: 0 };
  }
  const cost = tile.houseCost ?? 100;
  if (own.ownerSlot !== player.slotIndex) {
    return { ok: false, reason: "Bu mülk sana ait değil.", cost };
  }
  if (own.mortgaged) {
    return { ok: false, reason: "İpotekli mülke ev kurulamaz.", cost };
  }
  if (
    !hasFullColorGroup(ownerships, player.slotIndex, tile.colorGroup, true)
  ) {
    return {
      ok: false,
      reason: "Renk grubunun tamamına (ipoteksiz) sahip olmalısın.",
      cost,
    };
  }
  if (own.houses >= 5) {
    return { ok: false, reason: "Bu mülkte zaten Otel var.", cost };
  }
  if (player.cash < cost) {
    return { ok: false, reason: `Yetersiz nakit (Gereken: ₺${cost}).`, cost };
  }

  // Eşit dağılım kuralı: Gruptaki diğer caddelerden fazla ev olamaz
  const groupIndices = COLOR_GROUP_META[tile.colorGroup].tileIndices;
  const minHouses = Math.min(
    ...groupIndices.map((idx) => ownerships[idx]?.houses ?? 0)
  );
  if (own.houses > minHouses) {
    return {
      ok: false,
      reason: "Eşit dağılım kuralı: Önce gruptaki diğer caddelere ev kurmalısın.",
      cost,
    };
  }

  return { ok: true, cost };
}

// Eşit dağılım kuralıyla ev/otel satma kontrolü (%50 iade)
export function canSellHouseOnTile(
  tileIndex: number,
  player: MonopolyPlayerState,
  ownerships: Record<number, PropertyOwnership>
): { ok: boolean; reason?: string; refund: number } {
  const tile = MONOPOLY_BOARD_TILES[tileIndex];
  const own = ownerships[tileIndex];
  if (!tile || tile.type !== "street" || !tile.colorGroup || !own) {
    return { ok: false, reason: "Bu karede satılacak bina yok.", refund: 0 };
  }
  const refund = Math.floor((tile.houseCost ?? 100) / 2);
  if (own.ownerSlot !== player.slotIndex) {
    return { ok: false, reason: "Bu mülk sana ait değil.", refund };
  }
  if (own.houses <= 0) {
    return { ok: false, reason: "Bu mülkte kurulu ev/otel yok.", refund };
  }

  const groupIndices = COLOR_GROUP_META[tile.colorGroup].tileIndices;
  const maxHouses = Math.max(
    ...groupIndices.map((idx) => ownerships[idx]?.houses ?? 0)
  );
  if (own.houses < maxHouses) {
    return {
      ok: false,
      reason: "Eşit dağılım kuralı: Önce gruptaki daha çok evi olan caddeden satmalısın.",
      refund,
    };
  }

  return { ok: true, refund };
}

export function canMortgageTile(
  tileIndex: number,
  player: MonopolyPlayerState,
  ownerships: Record<number, PropertyOwnership>
): { ok: boolean; reason?: string; value: number } {
  const tile = MONOPOLY_BOARD_TILES[tileIndex];
  const own = ownerships[tileIndex];
  if (!tile || !own || !isBuyableTile(tile)) {
    return { ok: false, reason: "Bu kare ipotek edilemez.", value: 0 };
  }
  const value = tile.mortgageValue ?? Math.floor((tile.price ?? 100) / 2);
  if (own.ownerSlot !== player.slotIndex) {
    return { ok: false, reason: "Bu mülk sana ait değil.", value };
  }
  if (own.mortgaged) {
    return { ok: false, reason: "Bu mülk zaten ipotekli.", value };
  }
  if (tile.colorGroup) {
    const groupIndices = COLOR_GROUP_META[tile.colorGroup].tileIndices;
    const anyHouses = groupIndices.some(
      (idx) => (ownerships[idx]?.houses ?? 0) > 0
    );
    if (anyHouses) {
      return {
        ok: false,
        reason: "Bu renk grubundaki evleri satmadan ipotek yapamazsın.",
        value,
      };
    }
  }
  return { ok: true, value };
}

export function canUnmortgageTile(
  tileIndex: number,
  player: MonopolyPlayerState,
  ownerships: Record<number, PropertyOwnership>
): { ok: boolean; reason?: string; cost: number } {
  const tile = MONOPOLY_BOARD_TILES[tileIndex];
  const own = ownerships[tileIndex];
  if (!tile || !own || !isBuyableTile(tile)) {
    return { ok: false, reason: "Bu kare ipotekli değil.", cost: 0 };
  }
  const baseVal = tile.mortgageValue ?? Math.floor((tile.price ?? 100) / 2);
  const cost = Math.ceil(baseVal * 1.1);
  if (own.ownerSlot !== player.slotIndex) {
    return { ok: false, reason: "Bu mülk sana ait değil.", cost };
  }
  if (!own.mortgaged) {
    return { ok: false, reason: "Bu mülk ipotekli değil.", cost };
  }
  if (player.cash < cost) {
    return {
      ok: false,
      reason: `İpotek kaldırmak için ₺${cost} gerekli.`,
      cost,
    };
  }
  return { ok: true, cost };
}

// Oyuncunun toplam Net Servetini (Nakit + Mülk + Ev/Otel Değeri) hesaplar
export function calculatePlayerNetWorth(
  player: MonopolyPlayerState,
  ownerships: Record<number, PropertyOwnership>
): {
  cash: number;
  propertyValue: number;
  buildingValue: number;
  totalNetWorth: number;
  propertyCount: number;
  houseCount: number;
  hotelCount: number;
} {
  let propertyValue = 0;
  let buildingValue = 0;
  let propertyCount = 0;
  let houseCount = 0;
  let hotelCount = 0;

  for (const own of Object.values(ownerships)) {
    if (own.ownerSlot !== player.slotIndex) continue;
    const tile = MONOPOLY_BOARD_TILES[own.tileIndex];
    if (!tile) continue;
    propertyCount += 1;

    if (own.mortgaged) {
      propertyValue += tile.mortgageValue ?? Math.floor((tile.price ?? 0) / 2);
    } else {
      propertyValue += tile.price ?? 0;
    }

    if (own.houses > 0 && tile.houseCost) {
      buildingValue += own.houses * tile.houseCost;
      if (own.houses === 5) hotelCount += 1;
      else houseCount += own.houses;
    }
  }

  const cleanCash = Math.max(0, player.cash);
  return {
    cash: cleanCash,
    propertyValue,
    buildingValue,
    totalNetWorth: cleanCash + propertyValue + buildingValue,
    propertyCount,
    houseCount,
    hotelCount,
  };
}

// Kazanan ve sıralamadaki oyuncuların Net Servetini 0-10.000 puan bandına dengeli şekilde normalize eder
export function normalizeMonopolyScore(
  netWorth: number,
  rank: number,
  totalPlayers: number,
  bankrupt: boolean
): number {
  if (bankrupt) {
    const consolation = rank === 2 ? 950 : rank === 3 ? 600 : 350;
    return Math.min(10000, Math.max(250, consolation));
  }

  // Tipik Monopoly bitiş net serveti 1.800 - 4.500 ₺ arasındadır
  const wealthBonus = Math.round(Math.min(6200, Math.max(0, netWorth) * 1.45));

  if (rank === 1) {
    const champBase = totalPlayers >= 4 ? 3400 : totalPlayers === 3 ? 3000 : 2600;
    return Math.min(10000, Math.max(2200, champBase + wealthBonus));
  }
  if (rank === 2) {
    return Math.min(7500, Math.max(1100, 1200 + Math.round(wealthBonus * 0.65)));
  }
  if (rank === 3) {
    return Math.min(5500, Math.max(700, 750 + Math.round(wealthBonus * 0.45)));
  }
  return Math.min(4000, Math.max(400, 450 + Math.round(wealthBonus * 0.3)));
}

// ============================================================================
// YAPAY ZEKA (BOT AI) KARAR MOTORU
// ============================================================================

export function decideBotJailAction(
  bot: MonopolyPlayerState
): "use_card" | "pay_50" | "roll_doubles" {
  if (bot.jailFreeCards > 0) return "use_card";
  if (bot.cash >= 250) return "pay_50";
  return "roll_doubles";
}

export function decideBotBuyProperty(
  bot: MonopolyPlayerState,
  tileIndex: number,
  ownerships: Record<number, PropertyOwnership>
): boolean {
  const tile = MONOPOLY_BOARD_TILES[tileIndex];
  if (!tile || !tile.price) return false;
  if (bot.cash < tile.price) return false;

  // Eğer bu mülk botun bir renk grubunu tamamlıyorsa parası yettiği sürece kesin alır!
  if (tile.colorGroup) {
    const groupTiles = COLOR_GROUP_META[tile.colorGroup].tileIndices;
    const ownedByBot = groupTiles.filter(
      (idx) => ownerships[idx]?.ownerSlot === bot.slotIndex
    ).length;
    if (ownedByBot === groupTiles.length - 1) {
      return true;
    }
  }

  // İstasyon veya gruptan 1 mülkü zaten varsa güvenlik payını düşük tutar
  if (tile.type === "station") {
    return bot.cash >= tile.price + 60;
  }

  // Normal durumda satın aldıktan sonra en az ₺100 nakit tamponu kalsın
  return bot.cash >= tile.price + 100;
}

export function decideBotAuctionBid(
  bot: MonopolyPlayerState,
  tileIndex: number,
  currentBid: number,
  ownerships: Record<number, PropertyOwnership>
): number | null {
  const tile = MONOPOLY_BOARD_TILES[tileIndex];
  if (!tile || !tile.price) return null;

  let maxWilling = Math.round(tile.price * 1.05);
  if (tile.colorGroup) {
    const groupTiles = COLOR_GROUP_META[tile.colorGroup].tileIndices;
    const ownedByBot = groupTiles.filter(
      (idx) => ownerships[idx]?.ownerSlot === bot.slotIndex
    ).length;
    if (ownedByBot === groupTiles.length - 1) {
      maxWilling = Math.round(tile.price * 1.4);
    } else if (ownedByBot >= 1) {
      maxWilling = Math.round(tile.price * 1.2);
    }
  } else if (tile.type === "station") {
    maxWilling = Math.round(tile.price * 1.15);
  }

  const nextBid = currentBid + 10;
  if (nextBid <= maxWilling && bot.cash - nextBid >= 90) {
    if (maxWilling - currentBid >= 60 && bot.cash - (currentBid + 50) >= 120) {
      return 50;
    }
    return 10;
  }
  return null;
}

export function decideBotBuildOrUnmortgageStep(
  bot: MonopolyPlayerState,
  ownerships: Record<number, PropertyOwnership>
):
  | { action: "build"; tileIndex: number }
  | { action: "unmortgage"; tileIndex: number }
  | null {
  // 1. Tamamlanmış renk gruplarında ev/otel kur (en az ₺200 nakit tamponu koruyarak)
  for (const group of ALL_COLOR_GROUPS) {
    if (!hasFullColorGroup(ownerships, bot.slotIndex, group, true)) continue;
    const indices = COLOR_GROUP_META[group].tileIndices;
    // En az evi olan kareyi bul
    const sorted = [...indices].sort(
      (a, b) => (ownerships[a]?.houses ?? 0) - (ownerships[b]?.houses ?? 0)
    );
    for (const tIdx of sorted) {
      const check = canBuildHouseOnTile(tIdx, bot, ownerships);
      if (check.ok && bot.cash - check.cost >= 180) {
        return { action: "build", tileIndex: tIdx };
      }
    }
  }

  // 2. Nakdi bolsa ipotekli mülkünü kurtar
  for (const own of Object.values(ownerships)) {
    if (own.ownerSlot === bot.slotIndex && own.mortgaged) {
      const check = canUnmortgageTile(own.tileIndex, bot, ownerships);
      if (check.ok && bot.cash - check.cost >= 240) {
        return { action: "unmortgage", tileIndex: own.tileIndex };
      }
    }
  }

  return null;
}

export function decideBotLiquidationStep(
  bot: MonopolyPlayerState,
  ownerships: Record<number, PropertyOwnership>
):
  | { action: "mortgage"; tileIndex: number }
  | { action: "sell_house"; tileIndex: number }
  | null {
  // Önce tam renk grubu olmayan mülkleri ipotek et
  const myOwned = Object.values(ownerships).filter(
    (o) => o.ownerSlot === bot.slotIndex
  );

  for (const own of myOwned) {
    if (own.mortgaged) continue;
    const tile = MONOPOLY_BOARD_TILES[own.tileIndex];
    const inFullGroup =
      tile?.colorGroup &&
      hasFullColorGroup(ownerships, bot.slotIndex, tile.colorGroup, false);
    if (!inFullGroup) {
      const check = canMortgageTile(own.tileIndex, bot, ownerships);
      if (check.ok) {
        return { action: "mortgage", tileIndex: own.tileIndex };
      }
    }
  }

  // Sonra evleri eşit dağılım kuralıyla sat
  const withHouses = myOwned
    .filter((o) => o.houses > 0)
    .sort((a, b) => b.houses - a.houses);
  for (const own of withHouses) {
    const check = canSellHouseOnTile(own.tileIndex, bot, ownerships);
    if (check.ok) {
      return { action: "sell_house", tileIndex: own.tileIndex };
    }
  }

  // Son çare: kalan herhangi bir ipoteksiz mülkü ipotek et
  for (const own of myOwned) {
    if (own.mortgaged) continue;
    const check = canMortgageTile(own.tileIndex, bot, ownerships);
    if (check.ok) {
      return { action: "mortgage", tileIndex: own.tileIndex };
    }
  }

  return null;
}

export function evaluateTradeOfferForBot(
  offer: MonopolyTradeOffer,
  bot: MonopolyPlayerState,
  ownerships: Record<number, PropertyOwnership>
): { accepted: boolean; reason: string } {
  if (offer.requestedCash > bot.cash) {
    return {
      accepted: false,
      reason: "İstenen nakit miktarı botun mevcut nakdinden fazla.",
    };
  }

  const scoreTileForSlot = (tileIndex: number, viewerSlot: number): number => {
    const tile = MONOPOLY_BOARD_TILES[tileIndex];
    const own = ownerships[tileIndex];
    if (!tile) return 0;
    const base = own?.mortgaged
      ? tile.mortgageValue ?? 50
      : tile.price ?? 100;
    if (tile.colorGroup) {
      const groupIndices = COLOR_GROUP_META[tile.colorGroup].tileIndices;
      const viewerOwnedCount = groupIndices.filter(
        (idx) => idx !== tileIndex && ownerships[idx]?.ownerSlot === viewerSlot
      ).length;
      if (viewerOwnedCount === groupIndices.length - 1) {
        return Math.round(base * 1.65);
      }
      if (viewerOwnedCount >= 1) {
        return Math.round(base * 1.25);
      }
    }
    return base;
  };

  const incomingValue =
    offer.offeredCash +
    offer.offeredTileIndices.reduce(
      (acc, idx) => acc + scoreTileForSlot(idx, bot.slotIndex),
      0
    );

  const outgoingValue =
    offer.requestedCash +
    offer.requestedTileIndices.reduce(
      (acc, idx) => acc + scoreTileForSlot(idx, bot.slotIndex),
      0
    );

  if (incomingValue === 0 && outgoingValue === 0) {
    return { accepted: false, reason: "Boş takas teklifi kabul edilemez." };
  }

  if (incomingValue >= outgoingValue * 0.95) {
    return {
      accepted: true,
      reason: "Teklif stratejik değer açısından adil ve kazançlı bulundu!",
    };
  }

  return {
    accepted: false,
    reason: `Teklif edilen değer (₺${incomingValue}), istenen değerin (₺${outgoingValue}) altında kaldı.`,
  };
}
