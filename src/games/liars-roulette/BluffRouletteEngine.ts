/**
 * BluffRouletteEngine — Blöf Ruleti saf oyun mantığı (UI / Three.js bağımsız).
 *
 * Kurallar:
 *  - Her raunt hayatta kalan herkes 5 zarla başlar.
 *  - 1 (★) = JOKER, her yüzün yerine sayılır. İddialar 2..6 yüzleri üzerinden yapılır.
 *  - Yeni iddia: daha yüksek adet VEYA aynı adette daha yüksek yüz.
 *  - YALANCI! → eşleşen (yüz + joker) < iddia adedi ise iddia sahibi, aksi halde itiraz eden kaybeder.
 *  - Kaybeden 6 yuvalı tabancadan tetik çeker (rastgele 1 yuvada mermi).
 */

export type Phase = "bidding" | "revealing" | "roulette" | "gameover";

export interface SeatInput {
  slotIndex: number;
  name: string;
  avatar: string;
  isBot: boolean;
}

export interface PlayerState extends SeatInput {
  idx: number;
  alive: boolean;
  dice: number[];
  bulletChamberIndex: number; // 0..5
  currentChamber: number; // 0..6 (= Risk: X/6)
  bluffsCaught: number;
  survivedClicks: number;
  eliminationOrder: number | null;
}

export interface Bid {
  bidderIdx: number;
  quantity: number;
  face: number; // 2..6
}

export interface MatchedDie {
  playerIdx: number;
  dieIdx: number;
  value: number;
}

export interface ChallengeResult {
  challengerIdx: number;
  bidderIdx: number;
  bid: Bid;
  matchingTotal: number;
  matches: MatchedDie[];
  bidderToldTruth: boolean;
  loserIdx: number;
}

export interface TriggerPreview {
  victimIdx: number;
  /** Çekilen yuva numarası (1..6) */
  shotNumber: number;
  fatal: boolean;
}

export type BotAction =
  | { type: "bid"; quantity: number; face: number }
  | { type: "liar" };

export const DICE_PER_PLAYER = 5;
export const CHAMBERS = 6;

export function rollFiveDice(): number[] {
  return Array.from(
    { length: DICE_PER_PLAYER },
    () => 1 + Math.floor(Math.random() * 6)
  );
}

export class BluffRouletteEngine {
  players: PlayerState[];
  turnIdx = 0;
  round = 0;
  bid: Bid | null = null;
  phase: Phase = "bidding";
  lastChallenge: ChallengeResult | null = null;
  private eliminationCounter = 0;

  constructor(seats: SeatInput[]) {
    this.players = seats.map((s, idx) => ({
      ...s,
      idx,
      alive: true,
      dice: rollFiveDice(),
      bulletChamberIndex: Math.floor(Math.random() * CHAMBERS),
      currentChamber: 0,
      bluffsCaught: 0,
      survivedClicks: 0,
      eliminationOrder: null,
    }));
  }

  aliveCount(): number {
    return this.players.filter((p) => p.alive).length;
  }

  totalDice(): number {
    return this.aliveCount() * DICE_PER_PLAYER;
  }

  nextAlive(from: number): number {
    const n = this.players.length;
    for (let step = 1; step <= n; step++) {
      const c = (from + step) % n;
      if (this.players[c].alive) return c;
    }
    return from;
  }

  /** Yeni raunt: hayatta kalan herkes yeniden zar atar. */
  startRound(starterIdx: number): void {
    this.round += 1;
    this.players.forEach((p) => {
      if (p.alive) p.dice = rollFiveDice();
    });
    this.bid = null;
    this.lastChallenge = null;
    this.turnIdx = this.players[starterIdx]?.alive
      ? starterIdx
      : this.nextAlive(starterIdx);
    this.phase = "bidding";
  }

  isBidValid(
    quantity: number,
    face: number,
    prev: Bid | null = this.bid
  ): boolean {
    if (face < 2 || face > 6) return false;
    if (quantity < 1 || quantity > this.totalDice()) return false;
    if (!prev) return true;
    if (quantity > prev.quantity) return true;
    return quantity === prev.quantity && face > prev.face;
  }

  /** Mevcut iddiadan bir üst en küçük geçerli iddia (null = yükseltilemez). */
  suggestBid(): { quantity: number; face: number } | null {
    const total = this.totalDice();
    if (!this.bid) return { quantity: Math.min(2, total), face: 3 };
    if (this.bid.face < 6)
      return { quantity: this.bid.quantity, face: this.bid.face + 1 };
    if (this.bid.quantity < total)
      return { quantity: this.bid.quantity + 1, face: 2 };
    return null;
  }

  placeBid(quantity: number, face: number): boolean {
    if (this.phase !== "bidding") return false;
    if (!this.isBidValid(quantity, face)) return false;
    this.bid = { bidderIdx: this.turnIdx, quantity, face };
    this.turnIdx = this.nextAlive(this.turnIdx);
    return true;
  }

  /** YALANCI! KUPALARI AÇ! — Joker (1) dahil tüm eşleşmeleri sırayla toplar. */
  callLiar(): ChallengeResult | null {
    if (this.phase !== "bidding" || !this.bid) return null;
    const bid = this.bid;
    const matches: MatchedDie[] = [];
    this.players.forEach((p) => {
      if (!p.alive) return;
      p.dice.forEach((d, dieIdx) => {
        if (d === bid.face || d === 1) {
          matches.push({ playerIdx: p.idx, dieIdx, value: d });
        }
      });
    });
    const matchingTotal = matches.length;
    // Eşit veya fazlaysa iddia doğru → YALANCI diyen kaybeder.
    const bidderToldTruth = matchingTotal >= bid.quantity;
    const challengerIdx = this.turnIdx;
    const loserIdx = bidderToldTruth ? challengerIdx : bid.bidderIdx;
    const result: ChallengeResult = {
      challengerIdx,
      bidderIdx: bid.bidderIdx,
      bid,
      matchingTotal,
      matches,
      bidderToldTruth,
      loserIdx,
    };
    this.lastChallenge = result;
    this.phase = "revealing";
    return result;
  }

  /** Tetik sonucunu (durumu değiştirmeden) hesaplar — animasyon spoiler vermesin diye. */
  previewTrigger(): TriggerPreview | null {
    if (!this.lastChallenge) return null;
    const victim = this.players[this.lastChallenge.loserIdx];
    return {
      victimIdx: victim.idx,
      shotNumber: victim.currentChamber + 1,
      fatal: victim.currentChamber === victim.bulletChamberIndex,
    };
  }

  /** Tetik sonucunu oyun durumuna uygular. */
  commitTrigger(): TriggerPreview | null {
    const prev = this.previewTrigger();
    if (!prev || !this.lastChallenge) return null;
    const victim = this.players[prev.victimIdx];
    victim.currentChamber += 1;
    if (!this.lastChallenge.bidderToldTruth) {
      this.players[this.lastChallenge.challengerIdx].bluffsCaught += 1;
    }
    if (prev.fatal) {
      this.eliminationCounter += 1;
      victim.alive = false;
      victim.eliminationOrder = this.eliminationCounter;
    } else {
      victim.survivedClicks += 1;
    }
    this.phase = this.aliveCount() <= 1 ? "gameover" : "roulette";
    return prev;
  }

  /** Raunt sonrası yeni raundu başlatacak oyuncu (kaybeden hayattaysa o). */
  nextStarter(): number {
    const loser = this.lastChallenge?.loserIdx ?? 0;
    return this.players[loser].alive ? loser : this.nextAlive(loser);
  }

  winnerIdx(): number {
    const w = this.players.find((p) => p.alive);
    return w ? w.idx : 0;
  }

  /** Sıralama: hayatta kalan #1, diğerleri elenme sırasının tersi. */
  standings(): PlayerState[] {
    return [...this.players].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      return (b.eliminationOrder ?? 0) - (a.eliminationOrder ?? 0);
    });
  }

  /** Yapay zeka hamlesi: kendi zarlarına bakarak tahmin yürütür. */
  botAction(): BotAction {
    const me = this.players[this.turnIdx];
    const total = this.totalDice();
    const unknown = total - DICE_PER_PLAYER;
    const countFor = (face: number) =>
      me.dice.filter((d) => d === face || d === 1).length;
    // Her yüz için beklenen toplam (bilinmeyen zarların 1/3'ü eşleşir: yüz + joker)
    const expected = (face: number) => countFor(face) + unknown / 3;

    if (!this.bid) {
      let bestFace = 3;
      let bestVal = -1;
      for (let f = 2; f <= 6; f++) {
        const v = expected(f) + Math.random() * 0.4;
        if (v > bestVal) {
          bestVal = v;
          bestFace = f;
        }
      }
      const quantity = Math.max(1, Math.min(total, Math.floor(bestVal * 0.75)));
      return { type: "bid", quantity, face: bestFace };
    }

    const bid = this.bid;
    const believable = expected(bid.face);
    const gap = bid.quantity - believable;
    const mustCall = this.suggestBid() === null;
    if (mustCall || gap > 1.6 || (gap > 0.6 && Math.random() < 0.55)) {
      return { type: "liar" };
    }

    // En inandırıcı en küçük geçerli yükseltme
    let best: { quantity: number; face: number; score: number } | null = null;
    for (let q = bid.quantity; q <= Math.min(total, bid.quantity + 2); q++) {
      for (let f = 2; f <= 6; f++) {
        if (!this.isBidValid(q, f)) continue;
        const score = expected(f) - q - (q - bid.quantity) * 0.2 + Math.random() * 0.3;
        if (!best || score > best.score) best = { quantity: q, face: f, score };
      }
    }
    if (!best) return { type: "liar" };
    return { type: "bid", quantity: best.quantity, face: best.face };
  }
}
