"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Gamepad2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Music,
  Snowflake,
  Crown,
  Swords,
  Sparkles,
  Tv,
  Gauge,
} from "lucide-react";
import { usePerformance } from "@/lib/performance";
import { useChristmasTheme } from "@/lib/christmasTheme";
import SettingsModal from "./SettingsModal";
import {
  ALL_GAME_KEYS,
  FRAME_THEMES,
  getOverallRankTitle,
  subscribeActivityFeedRealtime,
  subscribeAllPlayersRealtime,
  type ActivityFeedEvent,
  type GameKey,
  type MultiplayerSeat,
  type PlayerDoc,
} from "@/lib/firestore";
import { initAnalytics } from "@/lib/firebase";
import { setActiveMatchHumanPlayer } from "@/lib/aiDifficulty";
import { sound } from "@/lib/sound";
import ProfileGateModal, {
  type GameLaunchSession,
} from "./profile/ProfileGateModal";
import PlayerDetailModal from "./profile/PlayerDetailModal";
import LeaderboardHub from "./leaderboard/LeaderboardHub";
import BlockBlastView from "@/games/block-blast/BlockBlastView";
import ChessView from "@/games/chess/ChessView";
import BilliardsView from "@/games/billiards/BilliardsView";
import SolitaireView from "@/games/solitaire/SolitaireView";
import SudokuView from "@/games/sudoku/SudokuView";
import ChainReactionView from "@/games/chain-reaction/ChainReactionView";
import LudoView from "@/games/ludo/LudoView";
import DotsSosView from "@/games/dots-sos/DotsSosView";
import TanksView from "@/games/tanks/TanksView";
import MemoryMatchView from "@/games/memory-match/MemoryMatchView";
import BuckshotView from "@/games/buckshot/BuckshotView";
import LiarsRouletteView from "@/games/liars-roulette/LiarsRouletteView";
import WireRouletteView from "@/games/wire-roulette/WireRouletteView";
import MonopolyView from "@/games/monopoly/MonopolyView";
import { AzulView } from "./games/azul/AzulView";
import { SplendorView } from "./games/splendor/SplendorView";
import { BlokusView } from "./games/blokus/BlokusView";
import { QuoridorView } from "./games/quoridor/QuoridorView";
import { CarcassonneView } from "./games/carcassonne/CarcassonneView";
import { TsuroView } from "./games/tsuro/TsuroView";
import { MiniRiskView } from "./games/mini-risk/MiniRiskView";
import { YahtzeeView } from "./games/yahtzee/YahtzeeView";
import { KingdominoView } from "./games/kingdomino/KingdominoView";
import { DiceArenaView } from "./games/dice-arena/DiceArenaView";
import Game2048View from "@/games/puzzles/Game2048View";
import MinesweeperView from "@/games/puzzles/MinesweeperView";
import WordleTrView from "@/games/puzzles/WordleTrView";
import Sliding15View from "@/games/puzzles/Sliding15View";
import LightsOutView from "@/games/puzzles/LightsOutView";
import NonogramView from "@/games/puzzles/NonogramView";
import MastermindView from "@/games/puzzles/MastermindView";
import SimonSaysView from "@/games/puzzles/SimonSaysView";
import WaterSortView from "@/games/puzzles/WaterSortView";
import MathSprintView from "@/games/puzzles/MathSprintView";
import { HowToPlayButton } from "./HowToPlayButton";
import ChristmasOverlay from "./christmas/ChristmasOverlay";
import PlayerAvatar from "./ui/PlayerAvatar";
import GameCoverArt from "./ui/GameCoverArt";

interface GameCardConfig {
  key: GameKey;
  title: string;
  icon: string;
  badge: string;
  category: "psychological" | "smartboard" | "classic" | "puzzle";
  playerCountTag: string;
  description: string;
  gradient: string;
  borderGlow: string;
}

const SPRING_LIQUID = {
  type: "spring" as const,
  stiffness: 380,
  damping: 28,
};

const ARCADE_GAMES: GameCardConfig[] = [
  // --- 3 YENİ YÜKSEK GERİLİMLİ PSİKOLOJİK DÜELLO OYUNU ---
  {
    key: "buckshot",
    title: "3D Buckshot Roulette",
    icon: "🔫",
    badge: "Three.js 3D • 1-4 Kişilik Sekizgen Masa",
    category: "psychological",
    playerCountTag: "Krupiye AI • 2P Düello • 3-4P Masa",
    description:
      "Tam 3D yeraltı odası, 1-2 kişilik düello veya 3-4 kişilik sekizgen masa, döner tüfek halkası, 4 ikonik maske ve 3D demir eşya sandığı!",
    gradient: "from-red-600/35 via-amber-900/25 to-stone-950/95",
    borderGlow: "hover:border-red-400/75",
  },
  {
    key: "liarsRoulette",
    title: "Blöf Ruleti (Liar's Table)",
    icon: "💀",
    badge: "Gizli Zar Kupası • Altıpatlar",
    category: "psychological",
    playerCountTag: "2-4 Kişilik Psikolojik Masa",
    description:
      "Kupanın altındaki 5 zara gizlice bak, iddiayı yükselt ya da 'YALANCI! KUPALARI AÇ!' diyerek rakibine tetik çektir!",
    gradient: "from-amber-600/30 via-stone-800/25 to-stone-950/95",
    borderGlow: "hover:border-amber-400/75",
  },
  {
    key: "wireRoulette",
    title: "Yüksek Gerilim (Kablo Ruleti)",
    icon: "⚡",
    badge: "8 Gergin Kablo • Voltmetre",
    category: "psychological",
    playerCountTag: "1-2 Kişilik Gerilim Düellosu",
    description:
      "3 Patlayıcı Faz, 4 Boş Hat, 1 Aşırı Yük! Yan keskiyle kabloları kes; Voltmetre, Çift Kesim ve İzolatör Eldiven kullan!",
    gradient: "from-yellow-500/25 via-rose-900/20 to-slate-950/95",
    borderGlow: "hover:border-yellow-400/75",
  },
  // --- 6 AKILLI TAHTA (2-4 KİŞİ) OYUNU ---
  {
    key: "monopoly",
    title: "Monopoly 12-E (İstanbul)",
    icon: "🎩",
    badge: "40 Kare Türkçe • Teneffüs & Klasik Mod",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "40 karelik klasik Türkçe İstanbul caddeleri, 15 turluk Hızlı Teneffüs modu (+3 tapu), canlı ihale, dokunmatik takas ve ev/otel kurma!",
    gradient: "from-emerald-500/30 via-teal-700/20 to-slate-950/95",
    borderGlow: "hover:border-emerald-400/75",
  },
  {
    key: "azul",
    title: "Azul (Çini Mozaik)",
    icon: "💠",
    badge: "Tabak Draftı • 5×5 Mozaik Duvar",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "Seramik tabaklardan aynı renk çinileri topla, sıra hatlarına diz ve mozaik duvarını kombolarla ör!",
    gradient: "from-cyan-500/30 via-sky-700/20 to-slate-950/95",
    borderGlow: "hover:border-cyan-400/75",
  },
  {
    key: "splendor",
    title: "Splendor (Mücevher Tüccarı)",
    icon: "💎",
    badge: "3 Seviye Market • 15 Prestij",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "Mücevher taşları topla, kalıcı indirim sağlayan kartlar satın al ve Soyluları kendine çekerek 15 prestije ilk ulaş!",
    gradient: "from-emerald-500/25 via-lime-700/20 to-slate-950/95",
    borderGlow: "hover:border-emerald-400/75",
  },
  {
    key: "blokus",
    title: "Blokus (Alan Kapmaca)",
    icon: "🟦",
    badge: "20×20 Tahta • 21 Parça",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "21 geometrik parçanı köşeden köşeye bağlayarak yerleştir! Kenar teması yasak, en çok kareyi kaplayan kazanır.",
    gradient: "from-blue-500/30 via-indigo-700/20 to-slate-950/95",
    borderGlow: "hover:border-blue-400/75",
  },
  {
    key: "quoridor",
    title: "Quoridor (Labirent Duvarı)",
    icon: "🧱",
    badge: "9×9 Labirent • Akıllı Yol Kontrolü",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "Piyonunu karşı kenara ilk ulaştırmaya çalışırken elindeki duvarlarla rakiplerinin yolunu uzat!",
    gradient: "from-amber-500/30 via-orange-700/20 to-slate-950/95",
    borderGlow: "hover:border-amber-400/75",
  },
  {
    key: "carcassonne",
    title: "Carcassonne (Kale & Yol)",
    icon: "🏰",
    badge: "Karo İnşaatı • Takipçi (Meeple)",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "Arazi karolarını döndürüp eşleştir, yol ve kalelere takipçi koy; tamamlanan yapılardan büyük puanlar topla!",
    gradient: "from-rose-500/30 via-amber-700/20 to-slate-950/95",
    borderGlow: "hover:border-rose-400/75",
  },
  {
    key: "tsuro",
    title: "Tsuro (Ejderha Yolu)",
    icon: "🐉",
    badge: "6×6 Kıvrımlı Yol • Hayatta Kal",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "Önüne kıvrımlı yol karosu yerleştirip ejderhanı ilerlet! Tahtadan taşmayan son usta kazanır.",
    gradient: "from-red-500/30 via-amber-800/20 to-slate-950/95",
    borderGlow: "hover:border-red-400/75",
  },
  {
    key: "miniRisk",
    title: "Mini Risk (Fetih Arenası)",
    icon: "🗺️",
    badge: "20 Bölge • Zar Savaşı",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "Takviye asker dağıt, komşu kıtalara zar savaşıyla saldır ve haritanın hakimi ol! 10 Tur veya Tam Fetih modu.",
    gradient: "from-orange-500/30 via-red-700/20 to-slate-950/95",
    borderGlow: "hover:border-orange-400/75",
  },
  {
    key: "yahtzee",
    title: "Yahtzee (5 Zar Avı)",
    icon: "🎲",
    badge: "3 Atış • 13 Kategori +35 Bonus",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "5 zarı salla, istediklerini kilitle; Full House, Büyük Sıralı ve Yahtzee kombinasyonlarıyla rekor puan yaz!",
    gradient: "from-purple-500/30 via-fuchsia-700/20 to-slate-950/95",
    borderGlow: "hover:border-purple-400/75",
  },
  {
    key: "kingdomino",
    title: "Kingdomino (Krallık Kurma)",
    icon: "👑",
    badge: "5×5 Krallık • Bölge × Taç",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "Taçlı arazi dominolarını seç, kalenin etrafına aynı arazileri birleştir ve en görkemli krallığı kur!",
    gradient: "from-yellow-500/30 via-amber-700/20 to-slate-950/95",
    borderGlow: "hover:border-yellow-400/75",
  },
  {
    key: "diceArena",
    title: "Zar Arenası (Kahraman Düellosu)",
    icon: "⚔️",
    badge: "4 Kahraman • 5 Özel Savaş Zarı",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "Şövalye, Büyücü, Ninja veya Robot seç! Kılıç, Kalkan, Yıldırım, Kalp ve Ulti zarlarıyla rakiplerini ele!",
    gradient: "from-indigo-500/30 via-violet-700/20 to-slate-950/95",
    borderGlow: "hover:border-indigo-400/75",
  },
  {
    key: "chainReaction",
    title: "Chain Reaction (Zincirleme)",
    icon: "⚛️",
    badge: "10x6 Izgara • Kritik Kütle",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "Titreyen 3D atom küreleri, komşu kareleri kendi rengine çeviren zincirleme patlama dalgaları!",
    gradient: "from-sky-500/25 via-blue-600/15 to-slate-900/90",
    borderGlow: "hover:border-sky-400/60",
  },
  {
    key: "ludo",
    title: "Hızlı Kızma Birader",
    icon: "🎲",
    badge: "Teneffüs Modu (2 Piyon)",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "10 dk teneffüse uygun 2 piyonlu hızlı kurallar, 3D zar kulesi, yıldızlı güvenli kareler ve taş kırma şovu!",
    gradient: "from-amber-500/25 via-orange-600/15 to-slate-900/90",
    borderGlow: "hover:border-amber-400/60",
  },
  {
    key: "dotsSos",
    title: "Kare Kapmaca & SOS Arenası",
    icon: "✨",
    badge: "Çift Modlu • Lazer Çizgi",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "İster neon çizgilerle kareleri avatarınla mühürle, ister S-O-S dizip parlayan lazerlerle kombo yap!",
    gradient: "from-fuchsia-500/25 via-purple-600/15 to-slate-900/90",
    borderGlow: "hover:border-fuchsia-400/60",
  },
  {
    key: "tanks",
    title: "Topçu Tanklar (Worms Tarzı)",
    icon: "💥",
    badge: "Parçalanabilir Arazi • Sapan",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "Gerçek zamanlı krater açan mermiler, rüzgar fiziği, 3'lü saçma, zıplayan bomba ve tek parmakla sapan nişanı!",
    gradient: "from-rose-500/25 via-red-600/15 to-slate-900/90",
    borderGlow: "hover:border-rose-400/60",
  },
  {
    key: "memoryMatch",
    title: "Hafıza Arenası (Eşleştirme)",
    icon: "🧠",
    badge: "6x4 & 8x4 • 3D Kart Çevirme",
    category: "smartboard",
    playerCountTag: "2-4 Kişilik Akıllı Tahta",
    description:
      "Geniş ekran 3D vektörel kartlar, 900ms sıra kilidi; eşleşme bulan oyuncu kombo çarpanıyla oynamaya devam eder!",
    gradient: "from-emerald-500/25 via-teal-600/15 to-slate-900/90",
    borderGlow: "hover:border-emerald-400/60",
  },
  // --- MEVCUT 5 KLASİK & DÜELLO OYUNU ---
  {
    key: "blockBlast",
    title: "Block Blast",
    icon: "🧱",
    badge: "Bulmaca & Kombo",
    category: "classic",
    playerCountTag: "Tek Kişilik Rekor",
    description:
      "3D jel/akrilik bloklar, hıza duyarlı sürükleme, domino patlama ve kıvılcım fiziği!",
    gradient: "from-cyan-500/25 via-indigo-600/15 to-slate-900/90",
    borderGlow: "hover:border-cyan-400/60",
  },
  {
    key: "chess",
    title: "Satranç",
    icon: "♟️",
    badge: "Yapay Zeka & 2 Kişilik Düello",
    category: "classic",
    playerCountTag: "1-2 Kişilik Düello",
    description:
      "Lichess Staunton turnuva taşları, kayan hamleler, Minimax AI veya saatli sınıf düellosu!",
    gradient: "from-amber-500/25 via-yellow-600/15 to-slate-900/90",
    borderGlow: "hover:border-amber-400/60",
  },
  {
    key: "billiards",
    title: "Bilardo (8-Top)",
    icon: "🎱",
    badge: "3D Işıklı Küre & 2 Kişilik",
    category: "classic",
    playerCountTag: "1-2 Kişilik Düello",
    description:
      "4x alt-adımlı fizik, speküler 3D top ışıklandırması, yaylı istaka ve 8-Top düellosu!",
    gradient: "from-emerald-500/25 via-green-600/15 to-slate-900/90",
    borderGlow: "hover:border-emerald-400/60",
  },
  {
    key: "solitaire",
    title: "Solitaire",
    icon: "🃏",
    badge: "3D Kart & Zafer Şelalesi",
    category: "classic",
    playerCountTag: "Tek Kişilik Rekor",
    description:
      "Keskin vektörel kartlar, 3D çevirme, yaylı uçuş, otomatik tamamlama ve zafer şelalesi!",
    gradient: "from-rose-500/25 via-pink-600/15 to-slate-900/90",
    borderGlow: "hover:border-rose-400/60",
  },
  {
    key: "sudoku",
    title: "Sudoku",
    icon: "🔢",
    badge: "4 Zorluk • Işık Dalgası",
    category: "classic",
    playerCountTag: "Tek Kişilik Rekor",
    description:
      "Benzersiz 9x9 üretici, kalem/not modu, satır-kutu tamamlama parıltı dalgası!",
    gradient: "from-indigo-500/25 via-purple-600/15 to-slate-900/90",
    borderGlow: "hover:border-indigo-400/60",
  },
  // --- 10 YENİ TEK KİŞİLİK PUZZLE OYUNU ---
  {
    key: "game2048",
    title: "2048 Neon",
    icon: "2️⃣",
    badge: "4×4 Kaydır & Birleştir",
    category: "puzzle",
    playerCountTag: "Tek Kişilik Puzzle",
    description:
      "Sayıları kaydırarak ikiye katla, 2048 taşına ulaş ve rekor puanını büyüt!",
    gradient: "from-amber-500/30 via-orange-700/20 to-slate-950/95",
    borderGlow: "hover:border-amber-400/75",
  },
  {
    key: "minesweeper",
    title: "Mayın Tarlası",
    icon: "💣",
    badge: "9×9 • Güvenli İlk Tık",
    category: "puzzle",
    playerCountTag: "Tek Kişilik Puzzle",
    description:
      "Sayı ipuçlarını çöz, bayraklarını dik ve tek bir mayına basmadan tarlayı temizle!",
    gradient: "from-rose-500/30 via-red-800/20 to-slate-950/95",
    borderGlow: "hover:border-rose-400/75",
  },
  {
    key: "wordleTr",
    title: "Kelime Avı TR",
    icon: "🔤",
    badge: "5 Harf • 6 Tahmin",
    category: "puzzle",
    playerCountTag: "Tek Kişilik Puzzle",
    description:
      "Türkçe 5 harfli gizli kelimeyi yeşil ve sarı renk ipuçlarıyla en az tahminde bul!",
    gradient: "from-emerald-500/30 via-teal-800/20 to-slate-950/95",
    borderGlow: "hover:border-emerald-400/75",
  },
  {
    key: "sliding15",
    title: "15-Taş Kaydırma",
    icon: "🔢",
    badge: "4×4 Klasik Zeka",
    category: "puzzle",
    playerCountTag: "Tek Kişilik Puzzle",
    description:
      "Karışık 1–15 taşlarını en az hamle ve en kısa sürede sıraya diz!",
    gradient: "from-sky-500/30 via-blue-800/20 to-slate-950/95",
    borderGlow: "hover:border-sky-400/75",
  },
  {
    key: "lightsOut",
    title: "Işıkları Söndür",
    icon: "💡",
    badge: "5×5 • 5 Seviye",
    category: "puzzle",
    playerCountTag: "Tek Kişilik Puzzle",
    description:
      "Her dokunuş 4 komşu ışığı tersine çevirir; tüm neon panoyu zekice söndür!",
    gradient: "from-yellow-500/30 via-amber-800/20 to-slate-950/95",
    borderGlow: "hover:border-yellow-400/75",
  },
  {
    key: "nonogram",
    title: "Nonogram 5×5",
    icon: "🖼️",
    badge: "7 Piksel Desen • Picross",
    category: "puzzle",
    playerCountTag: "Tek Kişilik Puzzle",
    description:
      "Satır ve sütun sayılarına göre kareleri boya, gizli piksel resmi ortaya çıkar!",
    gradient: "from-fuchsia-500/30 via-purple-800/20 to-slate-950/95",
    borderGlow: "hover:border-fuchsia-400/75",
  },
  {
    key: "mastermind",
    title: "Şifre Kırıcı",
    icon: "🔐",
    badge: "4 Renkli Kasa • 10 Hak",
    category: "puzzle",
    playerCountTag: "Tek Kişilik Puzzle",
    description:
      "6 neon renkten oluşan gizli kasa kodunu mantık yürüterek en az denemede kır!",
    gradient: "from-cyan-500/30 via-indigo-800/20 to-slate-950/95",
    borderGlow: "hover:border-cyan-400/75",
  },
  {
    key: "simonSays",
    title: "Hafıza Dizisi (Simon)",
    icon: "🎵",
    badge: "Müzikli Refleks & Hafıza",
    category: "puzzle",
    playerCountTag: "Tek Kişilik Puzzle",
    description:
      "Parlayan ve nota çalan renk sırasını aklında tut, hızlanan turlarda rekor kır!",
    gradient: "from-violet-500/30 via-purple-800/20 to-slate-950/95",
    borderGlow: "hover:border-violet-400/75",
  },
  {
    key: "waterSort",
    title: "Renk Tüpleri",
    icon: "🧪",
    badge: "4 Seviye • Geri Al",
    category: "puzzle",
    playerCountTag: "Tek Kişilik Puzzle",
    description:
      "Karışık neon sıvıları tüpler arasında aktararak her tüpü tek renge dönüştür!",
    gradient: "from-teal-500/30 via-emerald-800/20 to-slate-950/95",
    borderGlow: "hover:border-teal-400/75",
  },
  {
    key: "mathSprint",
    title: "Hızlı Matematik",
    icon: "⚡",
    badge: "60 Sn • ×4 Kombo",
    category: "puzzle",
    playerCountTag: "Tek Kişilik Puzzle",
    description:
      "60 saniyede hızlı zihinden işlem çöz, seri komboyla çarpanı ×4'e çıkar!",
    gradient: "from-orange-500/30 via-amber-800/20 to-slate-950/95",
    borderGlow: "hover:border-orange-400/75",
  },
];

const NAV_ITEMS: {
  key: "arcade" | "leaderboard" | "profiles";
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  pillClass: string;
  textActiveClass: string;
}[] = [
  {
    key: "arcade",
    label: "34 Oyun",
    Icon: Gamepad2,
    pillClass: "bg-rose-600 shadow-[0_0_16px_rgba(225,29,72,0.55)]",
    textActiveClass: "text-white",
  },
  {
    key: "leaderboard",
    label: "Sıralama",
    Icon: Trophy,
    pillClass: "bg-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.55)]",
    textActiveClass: "text-slate-950",
  },
  {
    key: "profiles",
    label: "Profiller",
    Icon: Users,
    pillClass: "bg-fuchsia-600 shadow-[0_0_16px_rgba(217,70,239,0.55)]",
    textActiveClass: "text-white",
  },
];

export default function ArcadeHub() {
  const [navSection, setNavSection] = useState<
    "arcade" | "leaderboard" | "profiles"
  >("arcade");
  const [filterCategory, setFilterCategory] = useState<
    "all" | "puzzle" | "psychological" | "smartboard" | "classic"
  >("all");

  // Aktif çalışan oyun oturumu (Sadece RAM'de tutulur; kesinlikle localStorage/cookie kullanılmaz!)
  const [activeSession, setActiveSession] = useState<GameLaunchSession | null>(
    null
  );
  const [sessionInstanceId, setSessionInstanceId] = useState(0);

  // Kombo enerjisi arttıkça dinamik arka plan aurora ışığı canlanır
  const [comboEnergy, setComboEnergy] = useState(0);

  // Zorunlu Profil Kapısı durumu
  const [gateTargetGame, setGateTargetGame] = useState<GameKey | null>(null);

  // Detaylı Oyuncu Kartı Modalı
  const [inspectedPlayer, setInspectedPlayer] = useState<PlayerDoc | null>(
    null
  );

  // Firestore Canlı Verileri
  const [players, setPlayers] = useState<PlayerDoc[]>([]);
  const [feedEvents, setFeedEvents] = useState<ActivityFeedEvent[]>([]);
  const [connStatus, setConnStatus] = useState<"connected" | "offline">(
    "connected"
  );
  const [muted, setMuted] = useState(false);

  // Noel & Yılbaşı Teması + Arka Plan Müziği (Global Context ile tüm 34 oyuna senkron)
  const { christmasEnabled, toggleChristmas } = useChristmasTheme();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { settings: perfSettings } = usePerformance();
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicVolume, setMusicVolume] = useState(0.38);
  const userPausedMusicRef = useRef(false);
  const bgAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = bgAudioRef.current;
    if (!audio) return;
    audio.volume = musicVolume;
  }, [musicVolume]);

  useEffect(() => {
    const audio = bgAudioRef.current;
    if (!audio) return;
    audio.volume = musicVolume;

    const tryPlayNow = () => {
      if (userPausedMusicRef.current) return;
      audio.muted = false;
      audio.volume = musicVolume;
      const p = audio.play();
      if (p) {
        p.then(() => {
          setMusicPlaying(true);
        }).catch(() => {
          // Tarayıcı ilk sesli autoplay'i engellerse herhangi bir etkileşimde anında başlat
        });
      }
    };

    tryPlayNow();

    const unlockAndPlay = () => {
      if (userPausedMusicRef.current) return;
      if (audio.paused || audio.muted) {
        tryPlayNow();
      }
    };

    const events: (keyof WindowEventMap)[] = [
      "pointerdown",
      "touchstart",
      "click",
      "keydown",
      "wheel",
    ];
    events.forEach((ev) =>
      window.addEventListener(ev, unlockAndPlay, { passive: true })
    );

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, unlockAndPlay));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleMusic = useCallback(() => {
    const audio = bgAudioRef.current;
    if (!audio) return;
    if (audio.paused) {
      userPausedMusicRef.current = false;
      audio.volume = musicVolume;
      audio
        .play()
        .then(() => setMusicPlaying(true))
        .catch(() => {});
    } else {
      userPausedMusicRef.current = true;
      audio.pause();
      setMusicPlaying(false);
    }
  }, [musicVolume]);

  const handleCycleMusicVolume = useCallback(() => {
    setMusicVolume((prev) => {
      if (prev < 0.25) return 0.38;
      if (prev < 0.55) return 0.68;
      return 0.18;
    });
  }, []);

  const handleToggleChristmas = useCallback(() => {
    sound.playClick();
    toggleChristmas();
  }, [toggleChristmas]);

  useEffect(() => {
    setMuted(sound.isMuted());
    initAnalytics().catch(() => {});

    const unsubPlayers = subscribeAllPlayersRealtime((list) => {
      setPlayers(list);
    }, setConnStatus);

    const unsubFeed = subscribeActivityFeedRealtime((events) => {
      setFeedEvents(events);
    });

    return () => {
      unsubPlayers();
      unsubFeed();
    };
  }, []);

  const handleComboEnergy = useCallback((comboLevel: number) => {
    setComboEnergy(Math.min(6, Math.max(0, comboLevel)));
  }, []);

  // Her oyunun o anki #1 Sınıf Liderini güvenli şekilde hesapla
  const gameChampions = useMemo(() => {
    const map = {} as Record<GameKey, PlayerDoc | null>;
    for (const gKey of ALL_GAME_KEYS) {
      let best: PlayerDoc | null = null;
      for (const p of players) {
        const sc = p.games?.[gKey]?.highScore ?? 0;
        if (sc > 0 && (!best || sc > (best.games?.[gKey]?.highScore ?? 0))) {
          best = p;
        }
      }
      map[gKey] = best;
    }
    return map;
  }, [players]);

  const playerAvatarUrlMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of players) {
      if (p.avatarUrl) map.set(p.id, p.avatarUrl);
    }
    return map;
  }, [players]);

  const filteredGames = useMemo(() => {
    if (filterCategory === "all") return ARCADE_GAMES;
    return ARCADE_GAMES.filter((g) => g.category === filterCategory);
  }, [filterCategory]);

  const openProfileGateForGame = (gameKey: GameKey) => {
    sound.playClick();
    setGateTargetGame(gameKey);
  };

  const handleConfirmLaunch = (session: GameLaunchSession) => {
    setActiveMatchHumanPlayer(session.player1?.id ?? null);
    setGateTargetGame(null);
    setComboEnergy(0);
    setSessionInstanceId((n) => n + 1);
    setActiveSession(session);
  };

  const handleExitGameToHub = () => {
    sound.playClick();
    setComboEnergy(0);
    setActiveSession(null);
  };

  // Oyun içinden "Yeni Oyun Başlat" denildiğinde aktif oturumu kapatıp tekrar Zorunlu Profil Kapısını açar!
  const handleRestartViaGate = () => {
    if (!activeSession) return;
    const gameToReopen = activeSession.game;
    setComboEnergy(0);
    setActiveSession(null);
    setGateTargetGame(gameToReopen);
  };

  const handleToggleSound = () => {
    setMuted(sound.toggleMute());
  };

  // Aktif oyun içindeki oyuncuların güncel kopyalarını canlı listeden bul
  const syncedP1 = activeSession
    ? players.find((p) => p.id === activeSession.player1.id) ??
      activeSession.player1
    : null;
  const syncedP2 = activeSession?.player2
    ? players.find((p) => p.id === activeSession.player2!.id) ??
      activeSession.player2
    : undefined;

  const syncedSeats: MultiplayerSeat[] = useMemo(() => {
    if (!activeSession?.seats) return [];
    return activeSession.seats.map((seat) => {
      if (seat.isBot) return seat;
      const fresh = players.find((p) => p.id === seat.player.id);
      return fresh ? { ...seat, player: fresh } : seat;
    });
  }, [activeSession?.seats, players]);

  const auroraBoost = 1 + comboEnergy * 0.14;
  const auroraOpacityTop = Math.min(0.55, 0.22 + comboEnergy * 0.06);
  const auroraOpacityBottom = Math.min(0.5, 0.17 + comboEnergy * 0.055);

  return (
    <div
      className={`relative flex h-dvh w-full flex-col items-center overflow-hidden select-none safe-area-pad sm:px-4 sm:py-3 ${
        activeSession
          ? "p-1 sm:p-2 touch-pan-y lg:touch-none"
          : christmasEnabled
          ? "pt-6 sm:pt-7 2xl:px-44"
          : ""
      }`}
    >
      {/* Arka Plan Yılbaşı Şarkıları Playlist'i (Siteye Girince Otomatik Başlar — İsteyen Kapatabilir) */}
      <audio
        ref={bgAudioRef}
        src="/audio/christmas-playlist.mp3"
        autoPlay
        loop
        playsInline
        preload="metadata"
        onPlay={() => setMusicPlaying(true)}
        onPause={() => setMusicPlaying(false)}
      />

      {/* Yılbaşı Süslemeleri, Kar Yağışı ve Köşelerden Geçen Noel Babalı Geyikli Kızaklar */}
      <ChristmasOverlay
        themeEnabled={christmasEnabled}
        inGame={Boolean(activeSession)}
        musicPlaying={musicPlaying}
        musicMuted={false}
        musicVolume={musicVolume}
        onToggleMusic={handleToggleMusic}
        onCycleVolume={handleCycleMusicVolume}
        onToggleTheme={handleToggleChristmas}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Dinamik GPU Hızlandırmalı Neon / Yılbaşı Aurora Ortam Işığı (Sadece Ana Menü & Blur Açıkken) */}
      {perfSettings.backgroundBlur && !activeSession && (
        <>
          <motion.div
            animate={{
              x: [-24, 28, -24],
              y: [-10, 18, -10],
              scale: [auroraBoost, auroraBoost * 1.08, auroraBoost],
              opacity: auroraOpacityTop,
            }}
            transition={{
              x: { repeat: Infinity, duration: 14, ease: "easeInOut" },
              y: { repeat: Infinity, duration: 11, ease: "easeInOut" },
              scale: { duration: 0.45 },
              opacity: { duration: 0.45 },
            }}
            className={`pointer-events-none absolute -top-28 left-1/4 h-80 w-[28rem] rounded-full blur-[115px] will-change-transform ${
              comboEnergy >= 3
                ? "bg-amber-500"
                : christmasEnabled
                ? "bg-rose-600"
                : comboEnergy >= 1
                ? "bg-cyan-400"
                : "bg-indigo-600"
            }`}
          />
          <motion.div
            animate={{
              x: [24, -30, 24],
              y: [12, -16, 12],
              scale: [auroraBoost, auroraBoost * 1.1, auroraBoost],
              opacity: auroraOpacityBottom,
            }}
            transition={{
              x: { repeat: Infinity, duration: 16, ease: "easeInOut" },
              y: { repeat: Infinity, duration: 13, ease: "easeInOut" },
              scale: { duration: 0.45 },
              opacity: { duration: 0.45 },
            }}
            className={`pointer-events-none absolute -bottom-28 right-1/5 h-80 w-96 rounded-full blur-[115px] will-change-transform ${
              comboEnergy >= 3
                ? "bg-rose-500"
                : christmasEnabled
                ? "bg-emerald-600"
                : "bg-fuchsia-600"
            }`}
          />
        </>
      )}

      {/* ÜST BAR (Mobil / Tablet / PC için tam uyumlu, taşmasız başlık ve navigasyon) */}
      {!activeSession && (
        <header className="relative z-20 flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 pb-2 shrink-0">
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            transition={SPRING_LIQUID}
            onClick={() => {
              sound.playClick();
              setComboEnergy(0);
              setActiveSession(null);
              setNavSection("arcade");
            }}
            className="flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer min-w-0"
          >
            <div
              className={`relative flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl text-lg sm:text-xl shadow-lg ${
                christmasEnabled
                  ? "bg-gradient-to-br from-rose-500 via-red-600 to-emerald-600 shadow-[0_0_24px_rgba(244,63,94,0.55)] ring-2 ring-amber-300/60"
                  : "bg-gradient-to-br from-cyan-400 via-indigo-500 to-fuchsia-600 shadow-[0_0_22px_rgba(99,102,241,0.5)]"
              }`}
            >
              {christmasEnabled ? "🎅" : "🕹️"}
              {christmasEnabled && (
                <span className="absolute -top-1.5 -right-1.5 text-xs">🎄</span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-sm sm:text-lg font-black tracking-tight text-white">
                  12-E Sınıf Oyun Merkezi
                </h1>
                <span
                  className={`hidden md:inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-black shrink-0 ${
                    christmasEnabled
                      ? "bg-rose-500/25 border-amber-300/50 text-amber-200"
                      : "bg-indigo-500/25 border-indigo-400/35 text-indigo-300"
                  }`}
                >
                  {christmasEnabled
                    ? "🎄 YILBAŞI ÖZEL • 34 OYUN"
                    : "34 OYUN • MOBİL, TABLET & PC"}
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-slate-300 hidden sm:block truncate">
                {christmasEnabled
                  ? "❄️ Mutlu Yıllar 12-E! • Mobil, Tablet & PC Uyumlu 34 Oyun"
                  : "Mobil, Tablet & PC Uyumlu • Hayalet PIN Koruması"}
              </p>
            </div>
          </motion.button>

          {/* Hızlı Kontroller (Müzik, Noel, Performans, Ses) */}
          <div className="flex items-center gap-1 sm:gap-1.5 order-2 md:order-3">
            {/* Christmas Playlist Arka Plan Müzik Çalar Hapı */}
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.94 }}
              transition={SPRING_LIQUID}
              onClick={handleToggleMusic}
              title={
                musicPlaying
                  ? "Christmas Playlist Müziğini Duraklat"
                  : "Christmas Playlist Müziğini Başlat"
              }
              className={`flex h-10 sm:h-[46px] items-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl border px-2.5 sm:px-3 transition cursor-pointer ${
                musicPlaying
                  ? "border-rose-400/55 bg-gradient-to-r from-rose-600/30 via-amber-500/20 to-emerald-600/30 text-amber-100 shadow-[0_0_20px_rgba(244,63,94,0.35)]"
                  : "border-white/12 bg-slate-900/85 hover:bg-slate-800 text-slate-300"
              }`}
            >
              {musicPlaying ? (
                <Pause className="h-4 w-4 text-amber-300 shrink-0" />
              ) : (
                <Play className="h-4 w-4 text-emerald-300 shrink-0 fill-current" />
              )}
              <div className="hidden xl:flex flex-col items-start leading-tight">
                <span className="text-[10px] font-black text-amber-200 flex items-center gap-1">
                  <Music className="h-3 w-3 text-rose-300" /> Christmas Playlist
                </span>
                <span className="text-[9px] font-bold text-slate-300">
                  {musicPlaying ? "Çalıyor • Kapatmak İçin Tıkla" : "Müziği Aç"}
                </span>
              </div>
              {musicPlaying && (
                <span className="hidden sm:flex items-end gap-0.5 h-3.5">
                  <span
                    className="animate-eq-bar w-0.5 h-full rounded-full bg-rose-400"
                    style={{ animationDelay: "0s" }}
                  />
                  <span
                    className="animate-eq-bar w-0.5 h-full rounded-full bg-amber-300"
                    style={{ animationDelay: "0.25s" }}
                  />
                  <span
                    className="animate-eq-bar w-0.5 h-full rounded-full bg-emerald-400"
                    style={{ animationDelay: "0.5s" }}
                  />
                </span>
              )}
            </motion.button>

            {/* Noel Teması Aç/Kapat Düğmesi */}
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              transition={SPRING_LIQUID}
              onClick={handleToggleChristmas}
              aria-label={christmasEnabled ? "Noel Temasını Kapat" : "Noel Temasını Aç"}
              title={christmasEnabled ? "Noel Temasını Kapat" : "Noel Temasını Aç"}
              className={`flex h-10 w-10 sm:h-[46px] sm:w-[46px] items-center justify-center rounded-xl sm:rounded-2xl border transition cursor-pointer ${
                christmasEnabled
                  ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.3)]"
                  : "border-white/12 bg-slate-900/85 hover:bg-slate-800 text-slate-400"
              }`}
            >
              <Snowflake className="h-4 w-4 sm:h-5 sm:w-5" />
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              transition={SPRING_LIQUID}
              onClick={() => {
                sound.playClick();
                setSettingsOpen(true);
              }}
              aria-label="Performans ve Çözünürlük Ayarları"
              title="Performans & Çözünürlük Ayarları"
              className={`flex h-10 sm:h-[46px] items-center gap-1.5 rounded-xl sm:rounded-2xl border px-2.5 sm:px-3 transition cursor-pointer ${
                perfSettings.quality === "low"
                  ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                  : "border-white/12 bg-slate-900/85 hover:bg-slate-800 text-slate-200"
              }`}
            >
              <Gauge className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline text-[11px] font-black">
                {perfSettings.quality === "low"
                  ? "Hızlı"
                  : perfSettings.quality === "medium"
                  ? "Orta"
                  : "HD"}
              </span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              transition={SPRING_LIQUID}
              onClick={handleToggleSound}
              aria-label={muted ? "Oyun Efektlerini Aç" : "Oyun Efektlerini Kapat"}
              title={muted ? "Oyun Efektlerini Aç" : "Oyun Efektlerini Kapat"}
              className="flex h-10 w-10 sm:h-[46px] sm:w-[46px] items-center justify-center rounded-xl sm:rounded-2xl border border-white/12 bg-slate-900/85 hover:bg-slate-800 text-slate-200 transition cursor-pointer"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 sm:h-5 sm:w-5 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 sm:h-5 sm:w-5 text-cyan-300" />
              )}
            </motion.button>
          </div>

          {/* Ana Navigasyon (Mobilde tam genişlik 2. satır; Tablet & PC'de tek satır) */}
          <div className="order-3 md:order-2 flex w-full md:w-auto items-center gap-1 rounded-2xl border border-white/12 bg-slate-900/85 p-1 backdrop-blur-md">
            {NAV_ITEMS.map((item) => {
              const isActive = navSection === item.key;
              const IconComp = item.Icon;
              return (
                <motion.button
                  key={item.key}
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING_LIQUID}
                  onClick={() => {
                    sound.playClick();
                    setNavSection(item.key);
                  }}
                  className={`relative flex-1 md:flex-none min-h-[40px] sm:min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl px-2.5 sm:px-4 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                    isActive
                      ? item.textActiveClass
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="hubNavPill"
                      transition={SPRING_LIQUID}
                      className={`absolute inset-0 rounded-xl ${item.pillClass}`}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <IconComp className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                </motion.button>
              );
            })}
          </div>
        </header>
      )}

      {/* ANA GÖVDE */}
      {activeSession && syncedP1 ? (
        <motion.main
          key={`${activeSession.game}_${sessionInstanceId}`}
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={SPRING_LIQUID}
          className="relative z-10 flex flex-1 w-full items-center justify-center min-h-0 overflow-hidden"
        >
          {/* MEVCUT 5 OYUN */}
          {activeSession.game === "blockBlast" && (
            <BlockBlastView
              player={syncedP1}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
              onComboEnergyChange={handleComboEnergy}
            />
          )}

          {activeSession.game === "chess" && (
            <ChessView
              mode={activeSession.mode === "duel" ? "duel" : "solo"}
              player1={syncedP1}
              player2={syncedP2}
              initialBotDifficulty={activeSession.botDifficulty}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}

          {activeSession.game === "billiards" && (
            <BilliardsView
              mode={activeSession.mode === "duel" ? "duel" : "solo"}
              player1={syncedP1}
              player2={syncedP2}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
              onComboEnergyChange={handleComboEnergy}
            />
          )}

          {activeSession.game === "solitaire" && (
            <SolitaireView
              player={syncedP1}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}

          {activeSession.game === "sudoku" && (
            <SudokuView
              player={syncedP1}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}

          {/* AKILLI TAHTA ÇOK OYUNCULU (2-4 KİŞİ) OYUNLAR */}
          {activeSession.game === "monopoly" && syncedSeats.length >= 2 && (
            <MonopolyView
              seats={syncedSeats}
              initialSubMode={activeSession.subMode}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
              onComboEnergyChange={handleComboEnergy}
            />
          )}

          {activeSession.game === "azul" && syncedSeats.length >= 2 && (
            <AzulView
              seats={syncedSeats}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}

          {activeSession.game === "splendor" && syncedSeats.length >= 2 && (
            <SplendorView
              seats={syncedSeats}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}

          {activeSession.game === "blokus" && syncedSeats.length >= 2 && (
            <BlokusView
              seats={syncedSeats}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}

          {activeSession.game === "quoridor" && syncedSeats.length >= 2 && (
            <QuoridorView
              seats={syncedSeats}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}

          {activeSession.game === "carcassonne" && syncedSeats.length >= 2 && (
            <CarcassonneView
              seats={syncedSeats}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}

          {activeSession.game === "tsuro" && syncedSeats.length >= 2 && (
            <TsuroView
              seats={syncedSeats}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}

          {activeSession.game === "miniRisk" && syncedSeats.length >= 2 && (
            <MiniRiskView
              seats={syncedSeats}
              initialSubMode={activeSession.subMode}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}

          {activeSession.game === "yahtzee" && syncedSeats.length >= 2 && (
            <YahtzeeView
              seats={syncedSeats}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}

          {activeSession.game === "kingdomino" && syncedSeats.length >= 2 && (
            <KingdominoView
              seats={syncedSeats}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}

          {activeSession.game === "diceArena" && syncedSeats.length >= 2 && (
            <DiceArenaView
              seats={syncedSeats}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}

          {activeSession.game === "chainReaction" &&
            syncedSeats.length >= 2 && (
              <ChainReactionView
                seats={syncedSeats}
                onBackToHub={handleExitGameToHub}
                onRequestNewGameWithGate={handleRestartViaGate}
                onComboEnergyChange={handleComboEnergy}
              />
            )}

          {activeSession.game === "ludo" && syncedSeats.length >= 2 && (
            <LudoView
              seats={syncedSeats}
              initialSubMode={activeSession.subMode}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
              onComboEnergyChange={handleComboEnergy}
            />
          )}

          {activeSession.game === "dotsSos" && syncedSeats.length >= 2 && (
            <DotsSosView
              seats={syncedSeats}
              initialSubMode={activeSession.subMode}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
              onComboEnergyChange={handleComboEnergy}
            />
          )}

          {activeSession.game === "tanks" && syncedSeats.length >= 2 && (
            <TanksView
              seats={syncedSeats}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
              onComboEnergyChange={handleComboEnergy}
            />
          )}

          {activeSession.game === "memoryMatch" && syncedSeats.length >= 2 && (
            <MemoryMatchView
              seats={syncedSeats}
              initialSubMode={activeSession.subMode}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
              onComboEnergyChange={handleComboEnergy}
            />
          )}

          {/* YENİ 3 YÜKSEK GERİLİMLİ PSİKOLOJİK DÜELLO OYUNU */}
          {activeSession.game === "buckshot" && (
            <BuckshotView
              mode={activeSession.mode}
              player1={syncedP1}
              player2={syncedP2}
              seats={syncedSeats}
              initialSubMode={activeSession.subMode}
              botDifficulty={activeSession.botDifficulty}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
              onComboEnergyChange={handleComboEnergy}
            />
          )}

          {activeSession.game === "liarsRoulette" &&
            syncedSeats.length >= 2 && (
              <LiarsRouletteView
                seats={syncedSeats}
                onBackToHub={handleExitGameToHub}
                onRequestNewGameWithGate={handleRestartViaGate}
                onComboEnergyChange={handleComboEnergy}
              />
            )}

          {activeSession.game === "wireRoulette" && (
            <WireRouletteView
              mode={activeSession.mode === "duel" ? "duel" : "solo"}
              player1={syncedP1}
              player2={syncedP2}
              botDifficulty={activeSession.botDifficulty}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
              onComboEnergyChange={handleComboEnergy}
            />
          )}

          {/* 10 YENİ TEK KİŞİLİK PUZZLE OYUNU */}
          {activeSession.game === "game2048" && (
            <Game2048View
              player={syncedP1}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}
          {activeSession.game === "minesweeper" && (
            <MinesweeperView
              player={syncedP1}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}
          {activeSession.game === "wordleTr" && (
            <WordleTrView
              player={syncedP1}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}
          {activeSession.game === "sliding15" && (
            <Sliding15View
              player={syncedP1}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}
          {activeSession.game === "lightsOut" && (
            <LightsOutView
              player={syncedP1}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}
          {activeSession.game === "nonogram" && (
            <NonogramView
              player={syncedP1}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}
          {activeSession.game === "mastermind" && (
            <MastermindView
              player={syncedP1}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}
          {activeSession.game === "simonSays" && (
            <SimonSaysView
              player={syncedP1}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}
          {activeSession.game === "waterSort" && (
            <WaterSortView
              player={syncedP1}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}
          {activeSession.game === "mathSprint" && (
            <MathSprintView
              player={syncedP1}
              allPlayers={players}
              onBackToHub={handleExitGameToHub}
              onRequestNewGameWithGate={handleRestartViaGate}
            />
          )}
        </motion.main>
      ) : (
        <main className="relative z-10 flex-1 w-full max-w-6xl overflow-y-auto pr-0.5 pb-6 min-h-0">
          <AnimatePresence mode="wait">
            {navSection === "arcade" ? (
              <motion.div
                key="sec-arcade"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_LIQUID}
                className="space-y-3.5"
              >
                {/* Canlı Akış Kayan Bant + Kategori Filtresi */}
                <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
                  <div className="flex-1 overflow-hidden rounded-2xl border border-amber-400/25 bg-slate-900/85 backdrop-blur-md">
                    <div className="flex items-center gap-2.5 px-3.5 py-2">
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-500/20 border border-amber-400/35 px-2 py-0.5 text-[10px] font-black uppercase text-amber-300">
                        <Sparkles className="h-3 w-3" /> Canlı Akış
                      </span>
                      <div className="relative flex-1 overflow-hidden whitespace-nowrap">
                        {feedEvents.length > 0 ? (
                          <motion.div
                            animate={{ x: ["0%", "-50%"] }}
                            transition={{
                              repeat: Infinity,
                              ease: "linear",
                              duration: Math.max(18, feedEvents.length * 5.5),
                            }}
                            className="inline-flex items-center gap-8 text-xs font-semibold text-slate-200 will-change-transform"
                          >
                            {[...feedEvents, ...feedEvents].map((ev, i) => (
                              <span
                                key={`${ev.id}-${i}`}
                                className="inline-flex items-center gap-1.5"
                              >
                                <PlayerAvatar
                                  inline
                                  avatarUrl={
                                    ev.avatarUrl ||
                                    playerAvatarUrlMap.get(ev.playerId)
                                  }
                                  avatar={ev.avatar || "🔥"}
                                  name={ev.playerName}
                                  className="h-4 w-4"
                                />
                                <span>{ev.message}</span>
                                <span className="text-amber-400/60">•</span>
                              </span>
                            ))}
                          </motion.div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            10 oyun hazır! Akıllı tahta veya bireysel oyunlardan
                            birini seçip rekor kır.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Kategori Seçici Haplar (Mobilde yatay kaydırmalı, PC/Tablette tek sıra) */}
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar rounded-2xl border border-white/12 bg-slate-900/85 p-1 shrink-0">
                    {[
                      { key: "all", label: "🎄 Tüm Oyunlar (34)" },
                      { key: "puzzle", label: "🧩 Tek Kişilik Puzzle (10)" },
                      {
                        key: "psychological",
                        label: "💀 Psikolojik Düello (3)",
                      },
                      {
                        key: "smartboard",
                        label: "🖥️ Akıllı Tahta (16)",
                      },
                      { key: "classic", label: "🎮 Klasik & Düello (5)" },
                    ].map((tab) => {
                      const active = filterCategory === tab.key;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => {
                            sound.playClick();
                            setFilterCategory(
                              tab.key as
                                | "all"
                                | "puzzle"
                                | "psychological"
                                | "smartboard"
                                | "classic"
                            );
                          }}
                          className={`shrink-0 whitespace-nowrap min-h-[38px] sm:min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                            active
                              ? "bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 10 Oyun Kartı Izgarası */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {filteredGames.map((g, idx) => {
                    const champ = gameChampions[g.key];
                    const champScore = champ?.games?.[g.key]?.highScore ?? 0;
                    const isSmartboard = g.category === "smartboard";

                    return (
                      <motion.div
                        key={g.key}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          ...SPRING_LIQUID,
                          delay: idx * 0.02,
                        }}
                        whileHover={{ y: -3, scale: 1.01 }}
                        className={`group flex flex-col justify-between rounded-3xl border border-white/12 bg-gradient-to-br ${g.gradient} ${g.borderGlow} p-3 sm:p-3.5 shadow-xl transition-colors will-change-transform`}
                      >
                        <div>
                          {/* 16:9 Özel Oyun Kapak Görseli + Üst Sağ Nasıl Oynanır Butonu */}
                          <div className="relative mb-2.5">
                            <GameCoverArt
                              gameKey={g.key}
                              title={g.title}
                              icon={g.icon}
                            />
                            <div className="absolute left-2 top-2">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black backdrop-blur-md ${
                                  isSmartboard
                                    ? "bg-slate-950/75 border-cyan-400/50 text-cyan-200"
                                    : "bg-slate-950/75 border-amber-400/45 text-amber-200"
                                }`}
                              >
                                {isSmartboard ? (
                                  <Tv className="h-3 w-3" />
                                ) : (
                                  <Swords className="h-3 w-3" />
                                )}
                                {g.playerCountTag}
                              </span>
                            </div>
                            <div className="absolute right-2 top-2">
                              <HowToPlayButton gameKey={g.key} variant="icon" />
                            </div>
                            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
                              <span className="truncate rounded-full border border-white/20 bg-slate-950/75 px-2.5 py-0.5 text-[9px] font-extrabold text-slate-200 backdrop-blur-md">
                                {g.badge}
                              </span>
                            </div>
                          </div>

                          <h2 className="text-base font-black text-white flex items-center gap-1.5">
                            <span>{g.icon}</span>
                            <span className="truncate">{g.title}</span>
                          </h2>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-300 line-clamp-2">
                            {g.description}
                          </p>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-white/10 space-y-2.5">
                          {/* Bu Oyunun Sınıf Şampiyonu */}
                          <div className="flex items-center justify-between text-xs">
                            <span className="inline-flex items-center gap-1 text-slate-400 font-semibold">
                              <Crown className="h-3.5 w-3.5 text-amber-400" />{" "}
                              Lider:
                            </span>
                            {champ ? (
                              <button
                                type="button"
                                onClick={() => setInspectedPlayer(champ)}
                                className="inline-flex items-center gap-1 font-extrabold text-amber-300 hover:underline cursor-pointer"
                              >
                                <PlayerAvatar
                                  inline
                                  avatarUrl={champ.avatarUrl}
                                  avatar={champ.avatar}
                                  name={champ.name}
                                  className="h-4 w-4"
                                />
                                <span className="truncate max-w-[95px]">
                                  {champ.name}
                                </span>
                                <span className="tabular-nums text-white">
                                  ({champScore.toLocaleString("tr-TR")})
                                </span>
                              </button>
                            ) : (
                              <span className="text-slate-500 italic text-[11px]">
                                Henüz rekor yok
                              </span>
                            )}
                          </div>

                          <motion.button
                            type="button"
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.95 }}
                            transition={SPRING_LIQUID}
                            onClick={() => openProfileGateForGame(g.key)}
                            className="w-full min-h-[52px] flex items-center justify-center gap-2 rounded-2xl bg-white/14 hover:bg-white/22 border border-white/20 py-2.5 text-xs sm:text-sm font-black text-white shadow transition-colors cursor-pointer"
                          >
                            <Play className="h-4 w-4 fill-current" /> Oyna
                            (Profil Seç)
                          </motion.button>
                        </div>
                      </motion.div>
                    );
                  })}

                  {/* Genel Sınıf Sıralaması Hızlı Özet Kartı */}
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...SPRING_LIQUID, delay: 0.18 }}
                    whileHover={{ y: -3, scale: 1.01 }}
                    className="flex flex-col justify-between rounded-3xl border border-amber-400/35 bg-gradient-to-br from-amber-500/20 via-slate-900/90 to-fuchsia-900/25 p-4 shadow-xl will-change-transform xl:col-span-2"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-2xl">🏆</span>
                        <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-2.5 py-0.5 text-[10px] font-black text-amber-300">
                          24 OYUN TOPLAMI • CANLI LİDERLİK
                        </span>
                      </div>
                      <h2 className="mt-2 text-base font-black text-white">
                        Genel Sınıf Krallığı (24 Oyun Rekor Toplamı)
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-300">
                        Psikolojik düello, akıllı tahta ve klasik oyunlardaki en
                        yüksek rekorlarının toplamı Genel Sınıf Sıralamanı
                        belirler!
                      </p>

                      <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {players.slice(0, 3).map((p, idx) => (
                          <motion.button
                            key={p.id}
                            type="button"
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => setInspectedPlayer(p)}
                            className="flex items-center justify-between rounded-xl bg-slate-950/70 border border-white/10 px-3 py-2 text-xs hover:border-amber-400/40 transition-colors cursor-pointer"
                          >
                            <span className="flex items-center gap-1.5 font-bold text-white truncate">
                              <span>
                                {idx === 0 ? "👑" : idx === 1 ? "🥈" : "🥉"}
                              </span>
                              <PlayerAvatar
                                inline
                                avatarUrl={p.avatarUrl}
                                avatar={p.avatar}
                                name={p.name}
                                className="h-4 w-4"
                              />
                              <span className="truncate">{p.name}</span>
                            </span>
                            <span className="font-black text-amber-300 tabular-nums ml-1">
                              {(p.overallBestScore ?? 0).toLocaleString(
                                "tr-TR"
                              )}{" "}
                              P
                            </span>
                          </motion.button>
                        ))}
                      </div>
                    </div>

                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.95 }}
                      transition={SPRING_LIQUID}
                      onClick={() => {
                        sound.playClick();
                        setNavSection("leaderboard");
                      }}
                      className="mt-3 min-h-[52px] w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-xs sm:text-sm font-black text-slate-950 shadow cursor-pointer"
                    >
                      <Trophy className="h-4 w-4" /> 🏆 Genel Toplam + 10 Oyun
                      Sıralamasını Aç
                    </motion.button>
                  </motion.div>
                </div>
              </motion.div>
            ) : navSection === "leaderboard" ? (
              <motion.div
                key="sec-leaderboard"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_LIQUID}
                className="flex justify-center"
              >
                <LeaderboardHub
                  players={players}
                  events={feedEvents}
                  connectionStatus={connStatus}
                  onSelectPlayer={(p) => setInspectedPlayer(p)}
                />
              </motion.div>
            ) : (
              /* Sınıf Profilleri Dizini */
              <motion.div
                key="sec-profiles"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_LIQUID}
                className="space-y-3"
              >
                <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3">
                  <div>
                    <h2 className="text-base font-black text-white">
                      12-E Sınıf Profilleri ({players.length})
                    </h2>
                    <p className="text-xs text-slate-400">
                      Herhangi bir arkadaşının kartına tıklayarak 10 oyundaki
                      tüm rekorlarını inceleyebilirsin.
                    </p>
                  </div>
                </div>

                {players.length === 0 ? (
                  <div className="rounded-3xl border border-white/10 bg-slate-900/80 p-10 text-center text-sm text-slate-400">
                    Henüz oluşturulmuş profil yok. Herhangi bir oyunda
                    &ldquo;Oyna&rdquo; butonuna tıklayarak ilk profili
                    oluşturabilirsin!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {players.map((p, idx) => {
                      const frame = FRAME_THEMES[p.frameColor];
                      const rankMeta = getOverallRankTitle(
                        p.overallBestScore ?? 0
                      );
                      return (
                        <motion.button
                          key={p.id}
                          type="button"
                          whileHover={{ scale: 1.02, y: -2 }}
                          whileTap={{ scale: 0.96 }}
                          transition={SPRING_LIQUID}
                          onClick={() => setInspectedPlayer(p)}
                          className="flex items-center justify-between rounded-2xl border border-white/12 bg-slate-900/85 hover:bg-slate-800/90 hover:border-indigo-400/50 p-3.5 text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <PlayerAvatar
                              avatarUrl={p.avatarUrl}
                              avatar={p.avatar}
                              name={p.name}
                              className={`h-12 w-12 rounded-2xl bg-gradient-to-br ${frame.bgClass} ${frame.ringClass} text-2xl`}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-black text-amber-300">
                                  #{idx + 1}
                                </span>
                                <span className="truncate text-sm font-black text-white">
                                  {p.name}
                                </span>
                              </div>
                              <div
                                className={`text-[11px] font-bold ${rankMeta.colorClass}`}
                              >
                                {rankMeta.title}
                              </div>
                              <div className="truncate text-[11px] italic text-slate-400">
                                &ldquo;{p.statusText}&rdquo;
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0 pl-2">
                            <div className="text-sm font-black text-white tabular-nums">
                              {(p.overallBestScore ?? 0).toLocaleString(
                                "tr-TR"
                              )}
                            </div>
                            <div className="text-[10px] text-cyan-300 font-semibold">
                              10 Oyun P
                            </div>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      )}

      {/* ZORUNLU PROFİL SEÇİM KAPISI (Oturum Hatırlanmaz — Her Oyunda Sorulur) */}
      <ProfileGateModal
        isOpen={Boolean(gateTargetGame)}
        targetGame={gateTargetGame}
        players={players}
        onCancel={() => setGateTargetGame(null)}
        onConfirmLaunch={handleConfirmLaunch}
      />

      {/* DETAYLI OYUNCU KARTI VE PIN DOĞRULAMALI PROFİL GÜNCELLEME */}
      <PlayerDetailModal
        player={inspectedPlayer}
        allPlayers={players}
        onClose={() => setInspectedPlayer(null)}
      />

      {/* PERFORMANS & ÇÖZÜNÜRLÜK AYARLARI MODALI */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        christmasEnabled={christmasEnabled}
        onToggleChristmas={handleToggleChristmas}
      />
    </div>
  );
}
