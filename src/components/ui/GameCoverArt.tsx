"use client";

import React, { useState } from "react";
import type { GameKey } from "@/lib/firestore";

// Nano Banana ile üretilmiş yüksek kaliteli 3D kapak görseli bulunan oyunlar
export const NANO_BANANA_COVERS: Partial<Record<GameKey, string>> = {
  azul: "/images/games/azul.jpg",
  billiards: "/images/games/billiards.jpg",
  blokus: "/images/games/blokus.jpg",
  buckshot: "/images/games/buckshot.jpg",
  carcassonne: "/images/games/carcassonne.jpg",
  chainReaction: "/images/games/chainReaction.jpg",
  chess: "/images/games/chess.jpg",
  diceArena: "/images/games/diceArena.jpg",
  dotsSos: "/images/games/dotsSos.jpg",
  kingdomino: "/images/games/kingdomino.jpg",
  liarsRoulette: "/images/games/liarsRoulette.jpg",
  nonogram: "/images/games/nonogram.jpg",
  splendor: "/images/games/splendor.jpg",
  tanks: "/images/games/tanks.jpg",
  tsuro: "/images/games/tsuro.jpg",
  wireRoulette: "/images/games/wireRoulette.jpg",
};

interface FallbackArtStyle {
  bg: string;
  orb1: string;
  orb2: string;
  accent: string;
  subIcons: string[];
}

const FALLBACK_ART: Partial<Record<GameKey, FallbackArtStyle>> = {
  monopoly: {
    bg: "from-emerald-800 via-teal-900 to-slate-950",
    orb1: "bg-emerald-400/35",
    orb2: "bg-amber-400/30",
    accent: "border-emerald-300/40",
    subIcons: ["🏠", "🎲", "💰"],
  },
  quoridor: {
    bg: "from-amber-800 via-orange-950 to-slate-950",
    orb1: "bg-amber-400/35",
    orb2: "bg-orange-500/30",
    accent: "border-amber-300/40",
    subIcons: ["🧱", "♟️", "🏁"],
  },
  miniRisk: {
    bg: "from-orange-800 via-red-950 to-slate-950",
    orb1: "bg-orange-400/35",
    orb2: "bg-rose-500/30",
    accent: "border-orange-300/40",
    subIcons: ["🗺️", "⚔️", "🎲"],
  },
  yahtzee: {
    bg: "from-purple-800 via-fuchsia-950 to-slate-950",
    orb1: "bg-fuchsia-400/35",
    orb2: "bg-amber-400/30",
    accent: "border-fuchsia-300/40",
    subIcons: ["🎲", "✨", "🏆"],
  },
  ludo: {
    bg: "from-amber-700 via-rose-900 to-indigo-950",
    orb1: "bg-amber-400/35",
    orb2: "bg-sky-400/30",
    accent: "border-amber-300/40",
    subIcons: ["🎲", "⭐", "🏁"],
  },
  memoryMatch: {
    bg: "from-emerald-800 via-teal-950 to-indigo-950",
    orb1: "bg-emerald-400/35",
    orb2: "bg-cyan-400/30",
    accent: "border-emerald-300/40",
    subIcons: ["🎁", "🃏", "⭐"],
  },
  blockBlast: {
    bg: "from-cyan-700 via-indigo-900 to-slate-950",
    orb1: "bg-cyan-400/40",
    orb2: "bg-fuchsia-500/35",
    accent: "border-cyan-300/45",
    subIcons: ["🟦", "🟨", "🟥"],
  },
  solitaire: {
    bg: "from-rose-800 via-emerald-950 to-slate-950",
    orb1: "bg-rose-400/35",
    orb2: "bg-amber-400/30",
    accent: "border-rose-300/40",
    subIcons: ["♥️", "♠️", "👑"],
  },
  sudoku: {
    bg: "from-indigo-800 via-violet-950 to-slate-950",
    orb1: "bg-indigo-400/40",
    orb2: "bg-cyan-400/30",
    accent: "border-indigo-300/45",
    subIcons: ["9️⃣", "🔢", "✨"],
  },
  game2048: {
    bg: "from-amber-600 via-orange-900 to-slate-950",
    orb1: "bg-amber-300/40",
    orb2: "bg-rose-500/30",
    accent: "border-amber-300/50",
    subIcons: ["2️⃣", "4️⃣", "8️⃣"],
  },
  minesweeper: {
    bg: "from-rose-800 via-slate-900 to-slate-950",
    orb1: "bg-rose-500/35",
    orb2: "bg-amber-400/30",
    accent: "border-rose-300/40",
    subIcons: ["🚩", "💣", "💥"],
  },
  wordleTr: {
    bg: "from-emerald-700 via-teal-950 to-slate-950",
    orb1: "bg-emerald-400/40",
    orb2: "bg-amber-400/35",
    accent: "border-emerald-300/45",
    subIcons: ["🟩", "🟨", "🔤"],
  },
  sliding15: {
    bg: "from-sky-700 via-blue-950 to-slate-950",
    orb1: "bg-sky-400/40",
    orb2: "bg-emerald-400/30",
    accent: "border-sky-300/45",
    subIcons: ["1️⃣", "2️⃣", "3️⃣"],
  },
  lightsOut: {
    bg: "from-yellow-700 via-amber-950 to-slate-950",
    orb1: "bg-yellow-300/45",
    orb2: "bg-orange-500/30",
    accent: "border-yellow-300/50",
    subIcons: ["💡", "🌟", "❄️"],
  },
  mastermind: {
    bg: "from-cyan-800 via-indigo-950 to-slate-950",
    orb1: "bg-cyan-400/40",
    orb2: "bg-fuchsia-400/30",
    accent: "border-cyan-300/45",
    subIcons: ["🔴", "🟢", "🟡"],
  },
  simonSays: {
    bg: "from-violet-700 via-purple-950 to-slate-950",
    orb1: "bg-violet-400/40",
    orb2: "bg-emerald-400/30",
    accent: "border-violet-300/45",
    subIcons: ["🎵", "🟩", "🟥"],
  },
  waterSort: {
    bg: "from-teal-700 via-emerald-950 to-slate-950",
    orb1: "bg-teal-400/40",
    orb2: "bg-cyan-400/35",
    accent: "border-teal-300/45",
    subIcons: ["🧪", "💧", "🌈"],
  },
  mathSprint: {
    bg: "from-orange-700 via-amber-950 to-slate-950",
    orb1: "bg-orange-400/40",
    orb2: "bg-yellow-300/35",
    accent: "border-orange-300/45",
    subIcons: ["⚡", "➕", "✖️"],
  },
};

interface GameCoverArtProps {
  gameKey: GameKey;
  title: string;
  icon: string;
}

export default function GameCoverArt({
  gameKey,
  title,
  icon,
}: GameCoverArtProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const coverSrc = NANO_BANANA_COVERS[gameKey];

  if (coverSrc && !imgFailed) {
    return (
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-white/15 bg-slate-950 shadow-inner">
        <img
          src={coverSrc}
          alt={title}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/20" />
      </div>
    );
  }

  const art = FALLBACK_ART[gameKey] ?? {
    bg: "from-indigo-800 via-slate-900 to-slate-950",
    orb1: "bg-cyan-400/35",
    orb2: "bg-fuchsia-400/30",
    accent: "border-white/25",
    subIcons: ["✨", "🎮", "🏆"],
  };

  return (
    <div
      className={`relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br ${art.bg} shadow-inner`}
    >
      {/* Arka Plan Izgara & Neon Işıklar */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.18) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />
      <div
        className={`pointer-events-none absolute -left-8 -top-8 h-28 w-28 rounded-full blur-2xl ${art.orb1}`}
      />
      <div
        className={`pointer-events-none absolute -bottom-8 -right-8 h-28 w-28 rounded-full blur-2xl ${art.orb2}`}
      />

      {/* Stilize Orta Sahne */}
      <div className="relative flex h-full w-full items-center justify-center gap-3 px-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-slate-950/45 text-xl -rotate-12 shadow-lg">
          {art.subIcons[0]}
        </span>
        <div
          className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 ${art.accent} bg-slate-950/55 text-4xl shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-sm transition-transform duration-300 group-hover:scale-110`}
        >
          {icon}
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-slate-950/45 text-xl rotate-12 shadow-lg">
          {art.subIcons[1]}
        </span>
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
    </div>
  );
}
