// Tüm oyunlar için ortak Yapay Zeka Güç Seviyesi (Kolay / Orta / Zor) ve Puan Katsayısı Sistemi

export type BotDifficulty = "easy" | "medium" | "hard";

export interface BotDifficultyConfig {
  key: BotDifficulty;
  label: string;
  shortLabel: string;
  icon: string;
  multiplier: number;
  multiplierLabel: string;
  description: string;
  badgeClass: string;
  activeButtonClass: string;
}

export const BOT_DIFFICULTY_ORDER: BotDifficulty[] = ["easy", "medium", "hard"];

export const BOT_DIFFICULTY_CONFIG: Record<BotDifficulty, BotDifficultyConfig> = {
  easy: {
    key: "easy",
    label: "Kolay",
    shortLabel: "Kolay AI",
    icon: "🟢",
    multiplier: 0.7,
    multiplierLabel: "0.7× Puan",
    description: "Rahat tempo • Bot ara sıra hatalı hamle yapar",
    badgeClass:
      "border-emerald-400/50 bg-emerald-500/20 text-emerald-200",
    activeButtonClass:
      "border-emerald-400 bg-emerald-500/25 text-emerald-100 shadow-[0_0_16px_rgba(16,185,129,0.3)]",
  },
  medium: {
    key: "medium",
    label: "Orta",
    shortLabel: "Orta AI",
    icon: "🟡",
    multiplier: 1.0,
    multiplierLabel: "1.0× Puan",
    description: "Dengeli rekabet • Standart sınıf puanı",
    badgeClass:
      "border-amber-400/50 bg-amber-500/20 text-amber-200",
    activeButtonClass:
      "border-amber-400 bg-amber-500/25 text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.3)]",
  },
  hard: {
    key: "hard",
    label: "Zor",
    shortLabel: "Zor AI",
    icon: "🔴",
    multiplier: 1.5,
    multiplierLabel: "1.5× Puan",
    description: "Usta yapay zeka • %50 ekstra bonus puan!",
    badgeClass:
      "border-rose-400/55 bg-rose-500/20 text-rose-200",
    activeButtonClass:
      "border-rose-400 bg-rose-500/25 text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.35)]",
  },
};

export function getBotDifficultyConfig(
  difficulty?: BotDifficulty | null
): BotDifficultyConfig {
  if (difficulty && BOT_DIFFICULTY_CONFIG[difficulty]) {
    return BOT_DIFFICULTY_CONFIG[difficulty];
  }
  return BOT_DIFFICULTY_CONFIG.medium;
}

export function getBotScoreMultiplier(
  difficulty?: BotDifficulty | null
): number {
  return getBotDifficultyConfig(difficulty).multiplier;
}

export function applyBotScoreMultiplier(
  rawScore: number,
  difficulty?: BotDifficulty | null
): number {
  const mult = getBotScoreMultiplier(difficulty);
  return Math.max(0, Math.round(rawScore * mult));
}

export interface BotSeatLike {
  isBot?: boolean;
  botDifficulty?: BotDifficulty;
  player?: {
    isBot?: boolean;
    botDifficulty?: BotDifficulty;
  };
}

/**
 * Tek bir koltuğun yapay zeka zorluk seviyesini güvenli şekilde döndürür.
 */
export function getSeatBotDifficulty(seat?: BotSeatLike | null): BotDifficulty {
  return seat?.botDifficulty ?? seat?.player?.botDifficulty ?? "medium";
}

/**
 * Bir çok oyunculu maçta yapay zeka varsa maçın geçerli AI zorluk seviyesini döndürür.
 * Birden fazla bot varsa en yüksek zorluk seviyesi esas alınır. Bot yoksa null döner.
 */
export function resolveMatchBotDifficulty(
  seats: BotSeatLike[]
): BotDifficulty | null {
  const bots = seats.filter((s) => s.isBot || s.player?.isBot);
  if (bots.length === 0) return null;

  const rank: Record<BotDifficulty, number> = {
    easy: 1,
    medium: 2,
    hard: 3,
  };

  let highest: BotDifficulty = "easy";
  for (const b of bots) {
    const d = getSeatBotDifficulty(b);
    if (rank[d] > rank[highest]) {
      highest = d;
    }
  }
  return highest;
}

// --- GİZLİ DİNAMİK ZORLUK AYARI (Çaktırmadan Oyuncuyu Motive Eden Comeback Sistemi) ---
// Oyuncu yapay zekaya karşı maç kaybettiğinde, arayüzde hiçbir şey belli etmeden
// bir sonraki maçta AI'ın gücü yumuşatılır; oyuncu kazanınca tekrar normale döner.

const lossStreakByPlayer = new Map<string, number>();
let activeHumanPlayerId: string | null = null;
let globalFallbackLossStreak = 0;

export function setActiveMatchHumanPlayer(playerId?: string | null): void {
  activeHumanPlayerId = playerId || null;
}

export function recordAiMatchOutcome(
  playerId: string | undefined,
  humanWon: boolean
): void {
  const key = playerId || activeHumanPlayerId;
  if (humanWon) {
    if (key) lossStreakByPlayer.set(key, 0);
    globalFallbackLossStreak = 0;
  } else {
    if (key) {
      const prev = lossStreakByPlayer.get(key) ?? 0;
      lossStreakByPlayer.set(key, Math.min(3, prev + 1));
    }
    globalFallbackLossStreak = Math.min(3, globalFallbackLossStreak + 1);
  }
}

/**
 * Aktif insan oyuncunun yapay zekaya karşı üst üste mağlubiyet sayısını (0..3) döndürür.
 * 0 = Normal, 1 = 1 kayıp (çaktırmadan kolaylaştırma aktif), 2+ = Güçlü geri dönüş desteği
 */
export function getActiveMercyLevel(playerId?: string): number {
  const key = playerId || activeHumanPlayerId;
  if (key && lossStreakByPlayer.has(key)) {
    return lossStreakByPlayer.get(key) ?? 0;
  }
  return globalFallbackLossStreak;
}

/**
 * Seçilen zorluk + gizli mağlubiyet serisine göre AI'ın arka planda kullanacağı
 * efektif zorluk seviyesini hesaplar (puan katsayısı ve arayüz etiketi DEĞİŞMEZ).
 */
export function getEffectiveBotDifficulty(
  selected: BotDifficulty = "medium",
  playerId?: string
): BotDifficulty {
  const mercy = getActiveMercyLevel(playerId);
  if (mercy >= 2) return "easy";
  if (mercy === 1) {
    if (selected === "hard") return "medium";
    return "easy";
  }
  return selected;
}

/**
 * Skorlanmış aday hamle listesinden zorluk seviyesine ve gizli geri dönüş desteğine göre hamle seçer.
 * Genel olarak daha keyifli ve yenilebilir bir oyun temposu hedefler;
 * oyuncu 1 maç kaybettiğinde çaktırmadan daha yumuşak hamleler seçerek kazanma şansı açar.
 */
export function pickScoredCandidate<T>(
  candidates: { item: T; score: number }[],
  difficulty: BotDifficulty = "medium"
): T | null {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0].item;

  const sorted = [...candidates].sort((a, b) => b.score - a.score);
  const mercy = getActiveMercyLevel();
  const eff = getEffectiveBotDifficulty(difficulty);

  // 2+ üst üste kayıp: Çaktırmadan oldukça yumuşak, oyuncuya alan bırakan hamleler
  if (mercy >= 2) {
    const startIdx = Math.min(
      sorted.length - 1,
      Math.floor(sorted.length * 0.45)
    );
    const softPool = sorted.slice(startIdx);
    return softPool[Math.floor(Math.random() * softPool.length)].item;
  }

  if (eff === "hard") {
    // Zor bile %82 en iyi hamle, %18 insansı ufak açık bırakır
    if (Math.random() < 0.82) {
      const topScore = sorted[0].score;
      const epsilon = Math.max(0.01, Math.abs(topScore) * 0.02);
      const bestTier = sorted.filter((c) => topScore - c.score <= epsilon);
      return bestTier[Math.floor(Math.random() * bestTier.length)].item;
    }
    const nearTop = sorted.slice(0, Math.min(sorted.length, 4));
    return nearTop[Math.floor(Math.random() * nearTop.length)].item;
  }

  if (eff === "medium") {
    // Orta: %48 en iyi hamle, %52 dengeli/yenilebilir üst-orta hamle
    // 1 kayıp sonrası (hard->medium) biraz daha yumuşak davranır
    const bestChance = mercy === 1 ? 0.34 : 0.48;
    if (Math.random() < bestChance) {
      return sorted[0].item;
    }
    const poolSize = Math.min(
      sorted.length,
      Math.max(2, Math.ceil(sorted.length * (mercy === 1 ? 0.6 : 0.45)))
    );
    return sorted[Math.floor(Math.random() * poolSize)].item;
  }

  // easy (veya 1 kayıp sonrası medium->easy):
  // Rahat ve oyuncuya bol fırsat tanıyan hamleler
  const weakChance = mercy >= 1 ? 0.82 : 0.72;
  if (Math.random() < weakChance) {
    const startIdx = Math.min(
      sorted.length - 1,
      Math.floor(sorted.length * (mercy >= 1 ? 0.4 : 0.3))
    );
    const tail = sorted.slice(startIdx);
    return tail[Math.floor(Math.random() * tail.length)].item;
  }
  const poolSize = Math.min(
    sorted.length,
    Math.max(2, Math.ceil(sorted.length * 0.65))
  );
  return sorted[Math.floor(Math.random() * poolSize)].item;
}
