"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  PiGameControllerBold as Gamepad2,
  PiTrophyBold as Trophy,
  PiUsersThreeBold as Users,
  PiSpeakerHighBold as Volume2,
  PiSpeakerSlashBold as VolumeX,
  PiPlayFill as Play,
  PiPauseFill as Pause,
  PiMusicNotesBold as Music,
  PiSnowflakeBold as Snowflake,
  PiCrownFill as Crown,
  PiSwordBold as Swords,
  PiTelevisionBold as Tv,
  PiGaugeBold as Gauge,
  PiArrowRightBold as ArrowRight,
} from "react-icons/pi";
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
import GameCoverArt, { NANO_BANANA_COVERS } from "./ui/GameCoverArt";
import GameLaunchTransition from "./ui/GameLaunchTransition";
import { useSpotlight } from "@/lib/useSpotlight";
import { useCardGlow } from "@/lib/useCardGlow";
import { SnowCap, WinterSprite, LightString, SantaHat } from "./christmas/WinterDeco";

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
    label: "Oyunlar",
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

const HUB_FILTERS: {
  key: "all" | "puzzle" | "psychological" | "smartboard" | "classic";
  label: string;
}[] = [
  { key: "all", label: "Tümü" },
  { key: "puzzle", label: "Puzzle" },
  { key: "psychological", label: "Psikolojik" },
  { key: "smartboard", label: "Akıllı Tahta" },
  { key: "classic", label: "Klasik" },
];

const HUB_CATEGORY_LABEL: Record<GameCardConfig["category"], string> = {
  puzzle: "Puzzle · Tek kişilik",
  psychological: "Psikolojik düello",
  smartboard: "Akıllı tahta",
  classic: "Klasik",
};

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
  useCardGlow();
  useSpotlight(!activeSession, 2600);

  const openProfileGateForGame = (gameKey: GameKey) => {
    sound.playClick();
    setGateTargetGame(gameKey);
  };

  // Oyuna geçiş animasyonu: önce ekran kapanır, oyun arkada yüklenir, sonra açılır.
  const [launching, setLaunching] = useState<GameLaunchSession | null>(null);

  const startSession = (session: GameLaunchSession) => {
    setActiveMatchHumanPlayer(session.player1?.id ?? null);
    setComboEnergy(0);
    setSessionInstanceId((n) => n + 1);
    setActiveSession(session);
  };

  const handleConfirmLaunch = (session: GameLaunchSession) => {
    setGateTargetGame(null);
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      startSession(session);
      return;
    }
    setLaunching(session);
  };

  const launchMeta = launching
    ? ARCADE_GAMES.find((g) => g.key === launching.game)
    : undefined;
  const launchPlayers = launching
    ? launching.seats && launching.seats.length > 0
      ? launching.seats.map((st) => st.player)
      : [launching.player1, launching.player2].filter((x): x is PlayerDoc => Boolean(x))
    : [];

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

  const renderNavTabs = () =>
    NAV_ITEMS.map((item) => {
      const IconComp = item.Icon;
      return (
        <button
          key={item.key}
          type="button"
          data-active={navSection === item.key}
          className="hub-tab"
          onClick={() => {
            sound.playClick();
            setNavSection(item.key);
          }}
        >
          <IconComp className="h-4 w-4 shrink-0" />
          {item.label}
        </button>
      );
    });

  return (
    <div
      className={`relative flex h-dvh w-full flex-col items-center overflow-hidden select-none ${
        activeSession
          ? "safe-area-pad p-1 sm:px-4 sm:py-3 sm:p-2 touch-pan-y lg:touch-none"
          : "hub"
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

      {/* ÜST BAR — sticky, kurumsal */}
      {!activeSession && (
        <header className="hub-header relative z-30 w-full shrink-0">
          <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setComboEnergy(0);
                setActiveSession(null);
                setNavSection("arcade");
              }}
              className="flex min-w-0 items-center gap-3 text-left cursor-pointer"
            >
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--hub-line-strong)] bg-[var(--hub-surface-2)] font-[family-name:var(--font-display,inherit)] text-[13px] font-bold tracking-tight text-white">
                12E
                <SantaHat />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[15px] font-semibold tracking-tight text-white">
                  12-E Game Studio
                </span>
                <span className="hub-eyebrow block !text-[10px]">
                  Oyun Merkezi
                </span>
              </span>
            </button>

            <nav className="hidden md:flex items-stretch">{renderNavTabs()}</nav>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleMusic}
                data-on={musicPlaying}
                aria-label={musicPlaying ? "Müziği duraklat" : "Müziği başlat"}
                title={musicPlaying ? "Müziği duraklat" : "Müziği başlat"}
                className="hub-icon-btn"
              >
                {musicPlaying ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Music className="h-4 w-4" />
                )}
                {musicPlaying && (
                  <span className="hidden sm:flex items-end gap-0.5 h-3">
                    <span className="animate-eq-bar w-0.5 h-full rounded-full bg-[var(--hub-accent)]" />
                    <span className="animate-eq-bar w-0.5 h-full rounded-full bg-[var(--hub-accent)]" style={{ animationDelay: "0.25s" }} />
                    <span className="animate-eq-bar w-0.5 h-full rounded-full bg-[var(--hub-accent)]" style={{ animationDelay: "0.5s" }} />
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={handleToggleSound}
                aria-label={muted ? "Efektleri aç" : "Efektleri kapat"}
                title={muted ? "Efektleri aç" : "Efektleri kapat"}
                className="hub-icon-btn"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={handleToggleChristmas}
                data-on={christmasEnabled}
                aria-label={christmasEnabled ? "Kış temasını kapat" : "Kış temasını aç"}
                title={christmasEnabled ? "Kış temasını kapat" : "Kış temasını aç"}
                className="hub-icon-btn"
              >
                <Snowflake className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setSettingsOpen(true);
                }}
                aria-label="Performans ayarları"
                title="Performans ayarları"
                className="hub-icon-btn"
              >
                <Gauge className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {perfSettings.quality === "low" ? "Hızlı" : perfSettings.quality === "medium" ? "Orta" : "HD"}
                </span>
              </button>
            </div>
          </div>
          <LightString />
          <nav className="md:hidden flex items-stretch justify-around border-t border-[var(--hub-line)] px-2 [&>button]:h-11 [&>button]:flex-1 [&>button]:justify-center">
            {renderNavTabs()}
          </nav>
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
        <main className="relative z-10 min-h-0 w-full flex-1 overflow-y-auto"><div className="mx-auto w-full max-w-7xl px-4 sm:px-6 pb-10">
          <AnimatePresence mode="wait">
            {navSection === "arcade" ? (
              <motion.div
                key="sec-arcade"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
              >
                {/* HERO */}
                <section className="grid gap-10 pb-10 pt-10 sm:pt-14 lg:grid-cols-[1.4fr_1fr] lg:items-end lg:pb-14 lg:pt-20">
                  <div>
                    <p className="hub-eyebrow">12-E Sınıf Platformu</p>
                    <h1 className="mt-4 text-[clamp(2.25rem,5.5vw,4rem)] font-bold leading-[1.04] text-white">
                      Sınıfın oyun merkezi.
                      <br />
                      <span className="text-[var(--hub-muted)]">
                        Tek yerde, herkes için.
                      </span>
                    </h1>
                    <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-[var(--hub-muted)]">
                      {ARCADE_GAMES.length} oyun, canlı sıralama ve oyuncu
                      profilleri. Telefon, tablet ve bilgisayarda aynı hesapla
                      oyna, rekorunu sınıfla yarıştır.
                    </p>
                    <div className="mt-8 flex flex-wrap gap-3">
                      <button
                        type="button"
                        className="hub-btn hub-btn-primary"
                        onClick={() => {
                          sound.playClick();
                          document
                            .getElementById("hub-games")
                            ?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                      >
                        Oyunlara göz at <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        className="hub-btn hub-btn-ghost"
                        onClick={() => {
                          sound.playClick();
                          setNavSection("leaderboard");
                        }}
                      >
                        <Trophy className="h-4 w-4" /> Sıralamayı gör
                      </button>
                    </div>
                  </div>

                  <dl className="relative grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-[var(--hub-line)] bg-[var(--hub-line)]">
                    <SnowCap seed="hero-stats" />
                    {[
                      { k: "Oyun", v: ARCADE_GAMES.length.toLocaleString("tr-TR") },
                      { k: "Oyuncu", v: players.length.toLocaleString("tr-TR") },
                      {
                        k: "En yüksek puan",
                        v: (players[0]?.overallBestScore ?? 0).toLocaleString("tr-TR"),
                      },
                    ].map((s) => (
                      <div key={s.k} className="bg-[var(--hub-surface)] px-4 py-5">
                        <dd className="hub-display text-2xl font-semibold tabular-nums text-white">
                          {s.v}
                        </dd>
                        <dt className="hub-eyebrow mt-1 !text-[10px]">{s.k}</dt>
                      </div>
                    ))}
                  </dl>
                </section>

                {/* CANLI AKIŞ */}
                <div className="hub-surface flex items-center gap-3 px-4 py-2.5">
                  <span className="hub-eyebrow flex shrink-0 items-center gap-2 !text-[10px]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Canlı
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
                        className="inline-flex items-center gap-8 text-[13px] text-[#c4c8d6] will-change-transform"
                      >
                        {[...feedEvents, ...feedEvents].map((ev, i) => (
                          <span key={`${ev.id}-${i}`} className="inline-flex items-center gap-2">
                            <PlayerAvatar
                              inline
                              avatarUrl={ev.avatarUrl || playerAvatarUrlMap.get(ev.playerId)}
                              avatar={ev.avatar || "🔥"}
                              name={ev.playerName}
                              className="h-4 w-4"
                            />
                            <span>{ev.message}</span>
                            <span className="text-[var(--hub-line-strong)]">/</span>
                          </span>
                        ))}
                      </motion.div>
                    ) : (
                      <span className="text-[13px] text-[var(--hub-muted)]">
                        Henüz etkinlik yok. İlk rekoru sen kır.
                      </span>
                    )}
                  </div>
                </div>

                {/* OYUNLAR */}
                <section id="hub-games" className="scroll-mt-6 pt-12">
                  <div className="flex flex-col gap-5 pb-6 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                      <p className="hub-eyebrow">Kütüphane</p>
                      <h2 className="mt-2 text-2xl font-semibold text-white">Tüm oyunlar</h2>
                    </div>
                    <div className="hub-seg no-scrollbar max-w-full self-start overflow-x-auto">
                      {HUB_FILTERS.map((tab) => {
                        const count =
                          tab.key === "all"
                            ? ARCADE_GAMES.length
                            : ARCADE_GAMES.filter((g) => g.category === tab.key).length;
                        return (
                          <button
                            key={tab.key}
                            type="button"
                            data-active={filterCategory === tab.key}
                            onClick={() => {
                              sound.playClick();
                              setFilterCategory(tab.key);
                            }}
                          >
                            {tab.label}
                            <span className="count">{count}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {filteredGames.map((g, idx) => {
                      const champ = gameChampions[g.key];
                      const champScore = champ?.games?.[g.key]?.highScore ?? 0;
                      const isSmartboard = g.category === "smartboard";
                      return (
                        <article
                          key={g.key}
                          className="hub-card hub-spot hub-fade"
                          style={{ animationDelay: `${Math.min(idx, 12) * 24}ms` }}
                        >
                          <SnowCap seed={g.key} />
                          <div className="cover">
                            <GameCoverArt gameKey={g.key} title={g.title} icon={g.icon} />
                            <WinterSprite seed={g.key} index={idx} />
                            <div className="absolute left-2.5 top-2.5">
                              <span className="hub-pill">
                                {isSmartboard ? <Tv className="h-3 w-3" /> : <Swords className="h-3 w-3" />}
                                {g.playerCountTag}
                              </span>
                            </div>
                            <div className="absolute right-2.5 top-2.5">
                              <HowToPlayButton gameKey={g.key} variant="icon" />
                            </div>
                          </div>

                          <div className="flex flex-1 flex-col p-4">
                            <p className="hub-eyebrow !text-[10px]">
                              {HUB_CATEGORY_LABEL[g.category]}
                            </p>
                            <h3 className="mt-1.5 truncate text-[17px] font-semibold text-white">
                              {g.title}
                            </h3>
                            <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[var(--hub-muted)]">
                              {g.description}
                            </p>

                            <div className="mt-auto space-y-3 pt-4">
                              <div className="flex items-center justify-between gap-2 border-t border-[var(--hub-line)] pt-3 text-xs">
                                <span className="inline-flex items-center gap-1.5 text-[var(--hub-muted)]">
                                  <Crown className="h-3.5 w-3.5" /> Lider
                                </span>
                                {champ ? (
                                  <button
                                    type="button"
                                    onClick={() => setInspectedPlayer(champ)}
                                    className="inline-flex min-w-0 items-center gap-1.5 text-[#d6d9e4] hover:text-white cursor-pointer"
                                  >
                                    <PlayerAvatar
                                      inline
                                      avatarUrl={champ.avatarUrl}
                                      avatar={champ.avatar}
                                      name={champ.name}
                                      className="h-4 w-4"
                                    />
                                    <span className="max-w-[90px] truncate">{champ.name}</span>
                                    <span className="tabular-nums text-[var(--hub-muted)]">
                                      {champScore.toLocaleString("tr-TR")}
                                    </span>
                                  </button>
                                ) : (
                                  <span className="text-[var(--hub-muted)]">Henüz rekor yok</span>
                                )}
                              </div>
                              <button
                                type="button"
                                className="play"
                                onClick={() => openProfileGateForGame(g.key)}
                              >
                                <Play className="h-3.5 w-3.5 fill-current" /> Oyna
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>

                {/* SIRALAMA ÖZETİ */}
                <section className="hub-surface mt-12 grid gap-6 p-6 lg:grid-cols-[1fr_1.4fr] lg:items-center">
                  <div>
                    <p className="hub-eyebrow">Genel sıralama</p>
                    <h2 className="mt-2 text-xl font-semibold text-white">Sınıfın en iyileri</h2>
                    <p className="mt-2 text-[13px] leading-relaxed text-[var(--hub-muted)]">
                      Tüm oyunlardaki en yüksek rekorların toplamı genel sıralamayı belirler.
                    </p>
                    <button
                      type="button"
                      className="hub-btn hub-btn-ghost mt-5"
                      onClick={() => {
                        sound.playClick();
                        setNavSection("leaderboard");
                      }}
                    >
                      Tam sıralamayı aç <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                  <ol className="divide-y divide-[var(--hub-line)] overflow-hidden rounded-lg border border-[var(--hub-line)]">
                    {players.slice(0, 3).map((p, i) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => setInspectedPlayer(p)}
                          className="flex w-full items-center gap-3 bg-[var(--hub-bg)] px-4 py-3 text-left transition-colors hover:bg-[var(--hub-surface-2)] cursor-pointer"
                        >
                          <span className="w-5 text-sm tabular-nums text-[var(--hub-muted)]">{i + 1}</span>
                          <PlayerAvatar
                            inline
                            avatarUrl={p.avatarUrl}
                            avatar={p.avatar}
                            name={p.name}
                            className="h-6 w-6"
                          />
                          <span className="flex-1 truncate text-sm font-medium text-white">{p.name}</span>
                          <span className="text-sm tabular-nums text-[#d6d9e4]">
                            {(p.overallBestScore ?? 0).toLocaleString("tr-TR")}
                          </span>
                        </button>
                      </li>
                    ))}
                    {players.length === 0 && (
                      <li className="bg-[var(--hub-bg)] px-4 py-6 text-sm text-[var(--hub-muted)]">
                        Henüz sıralama oluşmadı.
                      </li>
                    )}
                  </ol>
                </section>

                <footer className="mt-12 flex items-center justify-between border-t border-[var(--hub-line)] py-6 text-xs text-[var(--hub-muted)]">
                  <span>© {new Date().getFullYear()} 12-E Game Studio</span>
                  <span>Mobil, tablet ve masaüstü</span>
                </footer>
              </motion.div>
            ) : navSection === "leaderboard" ? (
              <motion.div
                key="sec-leaderboard"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_LIQUID}
                className="flex justify-center pt-8"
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
                className="space-y-4 pt-8"
              >
                <div>
                  <p className="hub-eyebrow">Topluluk</p>
                  <h2 className="mt-2 text-2xl font-semibold text-white">
                    Sınıf profilleri <span className="text-[var(--hub-muted)]">({players.length})</span>
                  </h2>
                  <p className="mt-2 text-[13px] text-[var(--hub-muted)]">
                    Bir kartı açarak oyuncunun tüm oyunlardaki rekorlarını incele.
                  </p>
                </div>

                {players.length === 0 ? (
                  <div className="hub-surface p-10 text-center text-sm text-[var(--hub-muted)]">
                    Henüz profil yok. Herhangi bir oyunda &ldquo;Oyna&rdquo; diyerek ilk profili oluştur.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {players.map((p, idx) => {
                      const frame = FRAME_THEMES[p.frameColor];
                      const rankMeta = getOverallRankTitle(p.overallBestScore ?? 0);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setInspectedPlayer(p)}
                          className="hub-card hub-spot hub-rise p-4 text-left cursor-pointer"
                          style={{ animationDelay: `${Math.min(idx, 12) * 40}ms` }}
                        >
                          <SnowCap seed={p.id} />
                          <WinterSprite seed={p.id} index={idx} size={38} className="pop !top-14 !left-auto !right-4" />
                          <div className="flex items-start justify-between">
                            <PlayerAvatar
                              avatarUrl={p.avatarUrl}
                              avatar={p.avatar}
                              name={p.name}
                              className={`h-14 w-14 rounded-2xl bg-gradient-to-br ${frame.bgClass} ${frame.ringClass} text-3xl`}
                            />
                            <span className="hub-pill">#{idx + 1}</span>
                          </div>
                          <div className="mt-4 truncate text-base font-semibold text-white">{p.name}</div>
                          <div className="mt-0.5 text-[12px] text-[var(--hub-muted)]">{rankMeta.title}</div>
                          <div className="mt-2 line-clamp-1 text-[12px] italic text-[var(--hub-muted)]">
                            &ldquo;{p.statusText}&rdquo;
                          </div>
                          <div className="mt-4 flex items-end justify-between border-t border-[var(--hub-line)] pt-3">
                            <span className="hub-eyebrow !text-[10px]">Toplam puan</span>
                            <span className="hub-display text-lg font-semibold tabular-nums text-white">
                              {(p.overallBestScore ?? 0).toLocaleString("tr-TR")}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div></main>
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

      {/* OYUNA GEÇİŞ ANİMASYONU */}
      {launching && (
        <GameLaunchTransition
          key={`launch-${launching.game}`}
          title={launchMeta?.title ?? launching.game}
          category={launchMeta ? HUB_CATEGORY_LABEL[launchMeta.category] : "Oyun"}
          coverUrl={NANO_BANANA_COVERS[launching.game]}
          players={launchPlayers}
          fast={perfSettings.quality === "low"}
          onCovered={() => startSession(launching)}
          onDone={() => setLaunching(null)}
        />
      )}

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
