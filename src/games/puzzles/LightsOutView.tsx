"use client";

import React, { useState, useCallback, useRef } from "react";
import confetti from "canvas-confetti";
import { clampGameScore, recordSoloGameResult } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { useChristmasTheme } from "@/lib/christmasTheme";
import SoloPuzzleShell, {
  type PuzzleResultOverlay,
  type SoloPuzzleCommonProps,
} from "./SoloPuzzleShell";

const N = 5;

function toggleAt(grid: boolean[][], r: number, c: number): boolean[][] {
  const next = grid.map((row) => [...row]);
  const dirs = [
    [0, 0],
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < N && nc >= 0 && nc < N) {
      next[nr][nc] = !next[nr][nc];
    }
  }
  return next;
}

// %100 çözülebilir seviye üretimi (tümü sönük panoya seviye sayısına göre rastgele basış uygular)
function generateLevel(level: number): boolean[][] {
  let g = Array.from({ length: N }, () => Array(N).fill(false));
  const presses = Math.min(12, 3 + level * 2);
  const used = new Set<string>();
  let count = 0;
  while (count < presses) {
    const r = Math.floor(Math.random() * N);
    const c = Math.floor(Math.random() * N);
    const key = `${r},${c}`;
    if (used.has(key)) continue;
    used.add(key);
    g = toggleAt(g, r, c);
    count++;
  }
  if (g.flat().every((x) => !x)) return generateLevel(level);
  return g;
}

export default function LightsOutView({
  player,
  allPlayers,
  onBackToHub,
  onRequestNewGameWithGate,
}: SoloPuzzleCommonProps) {
  const { christmasEnabled } = useChristmasTheme();
  const [level, setLevel] = useState(1);
  const [grid, setGrid] = useState<boolean[][]>(() => generateLevel(1));
  const [moves, setMoves] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [result, setResult] = useState<PuzzleResultOverlay | null>(null);
  const bestSavedRef = useRef(0);

  const litCount = grid.flat().filter(Boolean).length;

  const saveProgress = useCallback(
    async (newTotal: number, completedLevel: number) => {
      const clean = clampGameScore("lightsOut", newTotal);
      if (clean <= bestSavedRef.current) return false;
      bestSavedRef.current = clean;
      const res = await recordSoloGameResult(
        player,
        {
          game: "lightsOut",
          score: clean,
          won: true,
          modeLabel: `Seviye ${completedLevel} Geçildi`,
        },
        allPlayers
      );
      return res.isNewPersonalBest;
    },
    [player, allPlayers]
  );

  const handleTap = async (r: number, c: number) => {
    if (result) return;
    sound.playClick();
    const next = toggleAt(grid, r, c);
    const nextMoves = moves + 1;
    setGrid(next);
    setMoves(nextMoves);

    if (next.flat().every((cell) => !cell)) {
      const levelBonus = Math.max(400, 900 + level * 350 - nextMoves * 15);
      const nextScore = totalScore + levelBonus;
      setTotalScore(nextScore);
      sound.playVictory();
      try {
        confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
      } catch {}

      const isNewBest = await saveProgress(nextScore, level);

      if (level >= 5) {
        setResult({
          won: true,
          title: "Tüm 5 Seviye Söndürüldü!",
          subtitle: `Işık ustası! Toplam ${nextScore.toLocaleString("tr-TR")} puan kazandın.`,
          score: clampGameScore("lightsOut", nextScore),
          isNewBest,
        });
      } else {
        const nextLvl = level + 1;
        setLevel(nextLvl);
        setMoves(0);
        setGrid(generateLevel(nextLvl));
      }
    }
  };

  const handleReset = () => {
    setLevel(1);
    setGrid(generateLevel(1));
    setMoves(0);
    setTotalScore(0);
    setResult(null);
  };

  return (
    <SoloPuzzleShell
      gameKey="lightsOut"
      player={player}
      score={totalScore}
      statusText={`Seviye ${level}/5 — Bir kareye basınca kendisi ve 4 komşusu tersine döner!`}
      stats={[
        { label: "Seviye", value: `${level}/5`, accentClass: "text-yellow-300" },
        { label: "Yanan", value: litCount, accentClass: "text-amber-300" },
        { label: "Hamle", value: moves },
      ]}
      result={result}
      onBackToHub={onBackToHub}
      onRequestNewGameWithGate={onRequestNewGameWithGate}
      onPlayAgain={handleReset}
    >
      <div className="grid w-full max-w-[340px] sm:max-w-[380px] aspect-square grid-cols-5 gap-2 rounded-3xl border border-white/15 bg-slate-900/90 p-3 shadow-inner">
        {grid.map((row, r) =>
          row.map((lit, c) => (
            <button
              key={`${r}-${c}`}
              type="button"
              onClick={() => void handleTap(r, c)}
              className={`flex items-center justify-center rounded-2xl border-2 text-xl sm:text-2xl transition-all duration-150 active:scale-90 cursor-pointer ${
                lit
                  ? christmasEnabled
                    ? "border-amber-200 bg-gradient-to-br from-rose-500 via-amber-400 to-emerald-500 text-white shadow-[0_0_24px_rgba(251,191,36,0.85)]"
                    : "border-yellow-200 bg-gradient-to-br from-yellow-300 via-amber-400 to-orange-500 text-slate-950 shadow-[0_0_22px_rgba(251,191,36,0.75)]"
                  : christmasEnabled
                  ? "border-emerald-400/20 bg-emerald-950/60 text-emerald-700 hover:border-amber-300/40"
                  : "border-white/10 bg-slate-950/85 text-slate-700 hover:border-white/25"
              }`}
            >
              {lit ? (christmasEnabled ? "🌟" : "💡") : christmasEnabled ? "❄️" : "·"}
            </button>
          ))
        )}
      </div>
    </SoloPuzzleShell>
  );
}
