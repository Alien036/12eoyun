"use client";

import React, { useState, useCallback, useRef } from "react";
import confetti from "canvas-confetti";
import { Undo2 } from "lucide-react";
import { clampGameScore, recordSoloGameResult } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { useChristmasTheme } from "@/lib/christmasTheme";
import SoloPuzzleShell, {
  type PuzzleResultOverlay,
  type SoloPuzzleCommonProps,
} from "./SoloPuzzleShell";

const LIQUID_COLORS = [
  { id: 0, bg: "bg-cyan-400", label: "Siyan" },
  { id: 1, bg: "bg-rose-500", label: "Kırmızı" },
  { id: 2, bg: "bg-amber-400", label: "Altın" },
  { id: 3, bg: "bg-emerald-400", label: "Yeşil" },
  { id: 4, bg: "bg-fuchsia-500", label: "Fuşya" },
  { id: 5, bg: "bg-indigo-400", label: "İndigo" },
];

const CAPACITY = 4;

function isTubeSolved(tube: number[]): boolean {
  return tube.length === 0 || (tube.length === CAPACITY && tube.every((c) => c === tube[0]));
}

function isAllSolved(tubes: number[][]): boolean {
  return tubes.every(isTubeSolved);
}

function generateWaterLevel(level: number): number[][] {
  const colorCount = Math.min(6, 3 + level); // Seviye 1: 4 renk, Seviye 2: 5 renk, Seviye 3+: 6 renk
  const pool: number[] = [];
  for (let c = 0; c < colorCount; c++) {
    for (let k = 0; k < CAPACITY; k++) pool.push(c);
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const tubes: number[][] = [];
  for (let t = 0; t < colorCount; t++) {
    tubes.push(pool.slice(t * CAPACITY, (t + 1) * CAPACITY));
  }
  tubes.push([], []); // 2 boş yedek tüp
  if (isAllSolved(tubes)) return generateWaterLevel(level);
  return tubes;
}

export default function WaterSortView({
  player,
  allPlayers,
  onBackToHub,
  onRequestNewGameWithGate,
}: SoloPuzzleCommonProps) {
  const { christmasEnabled } = useChristmasTheme();
  const [level, setLevel] = useState(1);
  const [tubes, setTubes] = useState<number[][]>(() => generateWaterLevel(1));
  const [history, setHistory] = useState<number[][][]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<PuzzleResultOverlay | null>(null);
  const bestSavedRef = useRef(0);

  const saveProgress = useCallback(
    async (newScore: number, completedLevel: number) => {
      const clean = clampGameScore("waterSort", newScore);
      if (clean <= bestSavedRef.current) return false;
      bestSavedRef.current = clean;
      const res = await recordSoloGameResult(
        player,
        {
          game: "waterSort",
          score: clean,
          won: true,
          modeLabel: `Seviye ${completedLevel} Tamamlandı`,
        },
        allPlayers
      );
      return res.isNewPersonalBest;
    },
    [player, allPlayers]
  );

  const handleTubeTap = async (idx: number) => {
    if (result) return;
    if (selectedIdx === null) {
      if (tubes[idx].length === 0) return;
      sound.playClick();
      setSelectedIdx(idx);
      return;
    }

    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }

    const src = tubes[selectedIdx];
    const dst = tubes[idx];
    const topColor = src[src.length - 1];

    if (
      dst.length >= CAPACITY ||
      (dst.length > 0 && dst[dst.length - 1] !== topColor)
    ) {
      sound.playInvalid();
      setSelectedIdx(null);
      return;
    }

    // Üstteki aynı renkli tüm katmanları hedef tüpe aktar
    sound.playClick();
    const next = tubes.map((t) => [...t]);
    setHistory((h) => [...h.slice(-20), tubes.map((t) => [...t])]);

    while (
      next[selectedIdx].length > 0 &&
      next[selectedIdx][next[selectedIdx].length - 1] === topColor &&
      next[idx].length < CAPACITY
    ) {
      next[idx].push(next[selectedIdx].pop()!);
    }

    const nextMoves = moves + 1;
    setTubes(next);
    setMoves(nextMoves);
    setSelectedIdx(null);

    if (isAllSolved(next)) {
      const bonus = Math.max(600, 1200 + level * 400 - nextMoves * 10);
      const nextScore = score + bonus;
      setScore(nextScore);
      sound.playVictory();
      try {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      } catch {}

      const isNewBest = await saveProgress(nextScore, level);

      if (level >= 4) {
        setResult({
          won: true,
          title: "Tüm Renk Tüpleri Ayrıştırıldı!",
          subtitle: `4 seviyeyi de tamamlayarak ${nextScore.toLocaleString("tr-TR")} puan topladın!`,
          score: clampGameScore("waterSort", nextScore),
          isNewBest,
        });
      } else {
        const nextLvl = level + 1;
        window.setTimeout(() => {
          setLevel(nextLvl);
          setTubes(generateWaterLevel(nextLvl));
          setHistory([]);
          setMoves(0);
        }, 650);
      }
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || result) return;
    sound.playClick();
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setTubes(prev);
    setSelectedIdx(null);
  };

  const handleReset = () => {
    setLevel(1);
    setTubes(generateWaterLevel(1));
    setHistory([]);
    setSelectedIdx(null);
    setMoves(0);
    setScore(0);
    setResult(null);
  };

  return (
    <SoloPuzzleShell
      gameKey="waterSort"
      player={player}
      score={score}
      statusText={`Seviye ${level}/4 — Önce kaynak tüpe, sonra aynı renkli veya boş tüpe dokun!`}
      stats={[
        { label: "Seviye", value: `${level}/4`, accentClass: "text-teal-300" },
        { label: "Hamle", value: moves },
      ]}
      result={result}
      onBackToHub={onBackToHub}
      onRequestNewGameWithGate={onRequestNewGameWithGate}
      onPlayAgain={handleReset}
    >
      <div className="mb-3 flex items-center gap-2">
        <button
          type="button"
          disabled={history.length === 0}
          onClick={handleUndo}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 hover:bg-slate-800 px-3.5 text-xs font-extrabold text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <Undo2 className="h-3.5 w-3.5" /> Geri Al ({history.length})
        </button>
      </div>

      <div className="flex flex-wrap items-end justify-center gap-3 sm:gap-4 max-w-xl py-2">
        {tubes.map((tube, idx) => {
          const isSelected = selectedIdx === idx;
          const solved = tube.length === CAPACITY && isTubeSolved(tube);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => void handleTubeTap(idx)}
              className={`relative flex h-40 sm:h-48 w-14 sm:w-16 flex-col-reverse justify-start gap-1 rounded-b-3xl rounded-t-xl border-2 p-1.5 transition-all duration-150 cursor-pointer ${
                isSelected
                  ? "-translate-y-3 border-cyan-300 bg-slate-800/90 shadow-[0_0_24px_rgba(34,211,238,0.55)]"
                  : solved
                  ? "border-emerald-400/80 bg-emerald-950/35 shadow-[0_0_16px_rgba(52,211,153,0.35)]"
                  : "border-white/25 bg-slate-900/85 hover:border-white/50"
              }`}
            >
              {tube.map((colorId, slotIdx) => (
                <div
                  key={slotIdx}
                  className={`h-8 sm:h-10 w-full rounded-lg border border-white/25 ${LIQUID_COLORS[colorId]?.bg ?? "bg-slate-500"}`}
                />
              ))}
              {solved && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                  {christmasEnabled ? "🎄" : "✓"}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </SoloPuzzleShell>
  );
}
