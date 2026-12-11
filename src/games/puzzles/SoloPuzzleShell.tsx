"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, RotateCcw, Trophy, Sparkles } from "lucide-react";
import {
  FRAME_THEMES,
  GAME_LABELS,
  type PlayerDoc,
  type SoloPuzzleGameKey,
} from "@/lib/firestore";
import { HowToPlayButton } from "@/components/HowToPlayButton";
import PlayerAvatar from "@/components/ui/PlayerAvatar";
import { sound } from "@/lib/sound";
import { useChristmasTheme } from "@/lib/christmasTheme";

export interface SoloPuzzleCommonProps {
  player: PlayerDoc;
  allPlayers: PlayerDoc[];
  onBackToHub: () => void;
  onRequestNewGameWithGate: () => void;
  onComboEnergyChange?: (energy: number) => void;
}

export interface PuzzleResultOverlay {
  won: boolean;
  title: string;
  subtitle: string;
  score: number;
  isNewBest: boolean;
}

interface SoloPuzzleShellProps {
  gameKey: SoloPuzzleGameKey;
  player: PlayerDoc;
  score: number;
  statusText?: string;
  stats?: { label: string; value: string | number; accentClass?: string }[];
  result: PuzzleResultOverlay | null;
  onBackToHub: () => void;
  onRequestNewGameWithGate: () => void;
  onPlayAgain: () => void;
  children: React.ReactNode;
}

export default function SoloPuzzleShell({
  gameKey,
  player,
  score,
  statusText,
  stats = [],
  result,
  onBackToHub,
  onRequestNewGameWithGate,
  onPlayAgain,
  children,
}: SoloPuzzleShellProps) {
  const { christmasEnabled } = useChristmasTheme();
  const meta = GAME_LABELS[gameKey];
  const frame = FRAME_THEMES[player.frameColor] ?? FRAME_THEMES.cyan;
  const personalBest = Math.max(score, player.games?.[gameKey]?.highScore ?? 0);

  return (
    <div
      className={`relative flex h-full w-full max-w-3xl flex-col items-center justify-between overflow-hidden rounded-2xl sm:rounded-3xl border p-2 sm:p-4 shadow-2xl backdrop-blur-md select-none ${
        christmasEnabled
          ? "border-amber-300/45 bg-gradient-to-b from-[#240b18]/95 via-[#091c1b]/95 to-[#060f19]/95 xmas-snow-bg shadow-[0_0_45px_rgba(244,63,94,0.28)]"
          : "border-white/15 bg-slate-950/88"
      }`}
    >
      {christmasEnabled && (
        <div className="pointer-events-none absolute top-0 left-0 right-0 h-1.5 xmas-candy-stripe z-30" />
      )}
      {/* Üst Bar */}
      <div
        className={`flex w-full flex-wrap items-center justify-between gap-2 border-b pb-2 shrink-0 ${
          christmasEnabled ? "border-amber-300/25" : "border-white/10"
        }`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onBackToHub();
            }}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-white/15 bg-slate-900/90 hover:bg-slate-800 px-2.5 sm:px-3 text-xs font-extrabold text-slate-200 transition cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4 text-cyan-400" />
            <span className="hidden xs:inline">Lobi</span>
          </button>

          <div
            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 ${
              christmasEnabled
                ? "border-amber-300/40 bg-gradient-to-r from-rose-600/25 to-emerald-600/25"
                : "border-white/10 bg-slate-900/80"
            }`}
          >
            <span className="text-base sm:text-lg">{meta.icon}</span>
            <span className="text-xs sm:text-sm font-black text-white">
              {meta.title}
            </span>
            {christmasEnabled && <span className="text-xs">❄️</span>}
          </div>

          <HowToPlayButton gameKey={gameKey} variant="icon" />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/80 px-2.5 py-1">
            <PlayerAvatar
              avatarUrl={player.avatarUrl}
              avatar={player.avatar}
              name={player.name}
              className={`h-6 w-6 rounded-lg bg-gradient-to-br ${frame.bgClass} ${frame.ringClass} text-xs`}
            />
            <span className="max-w-[90px] truncate text-xs font-black text-white">
              {player.name}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onPlayAgain();
            }}
            title="Sıfırla"
            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-indigo-400/35 bg-indigo-500/15 hover:bg-indigo-500/25 px-2.5 sm:px-3 text-xs font-extrabold text-indigo-200 transition cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Yenile</span>
          </button>
        </div>
      </div>

      {/* Skor & İstatistik Şeridi */}
      <div className="mt-2 flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-slate-900/80 px-3 py-2 shrink-0">
        <div className="flex items-center gap-3 sm:gap-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Puan
            </div>
            <div className="text-base sm:text-lg font-black text-amber-300 tabular-nums leading-tight">
              {score.toLocaleString("tr-TR")}
            </div>
          </div>
          <div className="h-7 w-px bg-white/10" />
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Rekorun
            </div>
            <div className="text-sm sm:text-base font-black text-cyan-300 tabular-nums leading-tight">
              {personalBest.toLocaleString("tr-TR")}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stats.map((st, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-white/10 bg-slate-950/75 px-2.5 py-1 text-center"
            >
              <div className="text-[9px] font-bold uppercase text-slate-400">
                {st.label}
              </div>
              <div
                className={`text-xs sm:text-sm font-black tabular-nums ${
                  st.accentClass || "text-white"
                }`}
              >
                {st.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {statusText && (
        <div className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-center text-xs font-bold text-slate-200 shrink-0">
          {statusText}
        </div>
      )}

      {/* Ana Bulmaca Alanı */}
      <div className="relative flex flex-1 w-full min-h-0 flex-col items-center justify-center overflow-y-auto py-2 px-1">
        {children}
      </div>

      {/* Bitiş / Zafer Modalı */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/88 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              className="w-full max-w-sm rounded-3xl border border-amber-400/45 bg-slate-900/95 p-5 text-center shadow-[0_0_50px_rgba(251,191,36,0.28)]"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 border border-amber-400/40 text-3xl">
                {result.won ? "🏆" : meta.icon}
              </div>
              <h2 className="mt-3 text-xl font-black text-white">
                {result.title}
              </h2>
              <p className="mt-1 text-xs font-semibold text-slate-300">
                {result.subtitle}
              </p>

              <div className="mt-4 rounded-2xl border border-amber-400/35 bg-amber-500/15 py-3 px-4">
                <div className="flex items-center justify-center gap-1.5 text-[11px] font-black uppercase text-amber-300">
                  <Trophy className="h-3.5 w-3.5" /> Kazanılan Puan
                </div>
                <div className="mt-0.5 text-3xl font-black text-white tabular-nums">
                  {result.score.toLocaleString("tr-TR")} P
                </div>
                {result.isNewBest && (
                  <div className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-fuchsia-400/50 bg-fuchsia-500/25 px-2.5 py-0.5 text-[10px] font-black text-fuchsia-200">
                    <Sparkles className="h-3 w-3" /> YENİ KİŞİSEL REKOR!
                  </div>
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onBackToHub();
                  }}
                  className="min-h-[46px] rounded-2xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-extrabold text-slate-200 transition cursor-pointer"
                >
                  Ana Menü
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onPlayAgain();
                  }}
                  className="min-h-[46px] rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-xs font-black text-white shadow hover:brightness-110 transition cursor-pointer"
                >
                  Tekrar Oyna
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onRequestNewGameWithGate();
                }}
                className="mt-2 w-full py-1.5 text-[11px] font-bold text-slate-400 hover:text-cyan-300 transition cursor-pointer"
              >
                Başka Profille Oyna →
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
