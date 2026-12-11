"use client";

import React, { useState, useCallback, useRef } from "react";
import confetti from "canvas-confetti";
import { Paintbrush, X } from "lucide-react";
import { clampGameScore, recordSoloGameResult } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { useChristmasTheme } from "@/lib/christmasTheme";
import SoloPuzzleShell, {
  type PuzzleResultOverlay,
  type SoloPuzzleCommonProps,
} from "./SoloPuzzleShell";

interface NonogramPuzzle {
  name: string;
  icon: string;
  grid: number[][]; // 5x5 of 0 | 1
}

const PUZZLES: NonogramPuzzle[] = [
  {
    name: "Noel Ağacı",
    icon: "🎄",
    grid: [
      [0, 0, 1, 0, 0],
      [0, 1, 1, 1, 0],
      [1, 1, 1, 1, 1],
      [0, 1, 1, 1, 0],
      [0, 0, 1, 0, 0],
    ],
  },
  {
    name: "Hediye Kutusu",
    icon: "🎁",
    grid: [
      [0, 1, 0, 1, 0],
      [1, 1, 1, 1, 1],
      [1, 0, 1, 0, 1],
      [1, 1, 1, 1, 1],
      [1, 0, 1, 0, 1],
    ],
  },
  {
    name: "Kalp",
    icon: "❤️",
    grid: [
      [0, 1, 0, 1, 0],
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [0, 1, 1, 1, 0],
      [0, 0, 1, 0, 0],
    ],
  },
  {
    name: "Ev",
    icon: "🏠",
    grid: [
      [0, 0, 1, 0, 0],
      [0, 1, 1, 1, 0],
      [1, 1, 1, 1, 1],
      [1, 0, 1, 0, 1],
      [1, 1, 1, 1, 1],
    ],
  },
  {
    name: "Taç",
    icon: "👑",
    grid: [
      [1, 0, 1, 0, 1],
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [0, 1, 1, 1, 0],
      [0, 1, 1, 1, 0],
    ],
  },
  {
    name: "Gülen Yüz",
    icon: "😊",
    grid: [
      [0, 1, 0, 1, 0],
      [0, 1, 0, 1, 0],
      [0, 0, 0, 0, 0],
      [1, 0, 0, 0, 1],
      [0, 1, 1, 1, 0],
    ],
  },
  {
    name: "Roket",
    icon: "🚀",
    grid: [
      [0, 0, 1, 0, 0],
      [0, 1, 1, 1, 0],
      [0, 1, 0, 1, 0],
      [1, 1, 1, 1, 1],
      [1, 0, 1, 0, 1],
    ],
  },
  {
    name: "Kupa",
    icon: "🏆",
    grid: [
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [0, 1, 1, 1, 0],
      [0, 0, 1, 0, 0],
      [0, 1, 1, 1, 0],
    ],
  },
  {
    name: "Elmas",
    icon: "💎",
    grid: [
      [0, 0, 1, 0, 0],
      [0, 1, 1, 1, 0],
      [1, 1, 0, 1, 1],
      [0, 1, 1, 1, 0],
      [0, 0, 1, 0, 0],
    ],
  },
];

function computeClues(line: number[]): number[] {
  const clues: number[] = [];
  let run = 0;
  for (const v of line) {
    if (v === 1) run++;
    else if (run > 0) {
      clues.push(run);
      run = 0;
    }
  }
  if (run > 0) clues.push(run);
  return clues.length > 0 ? clues : [0];
}

function emptyMarkGrid(): (0 | 1 | 2)[][] {
  return Array.from({ length: 5 }, () => [0, 0, 0, 0, 0]);
}

export default function NonogramView({
  player,
  allPlayers,
  onBackToHub,
  onRequestNewGameWithGate,
}: SoloPuzzleCommonProps) {
  const { christmasEnabled } = useChristmasTheme();
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [marks, setMarks] = useState<(0 | 1 | 2)[][]>(() => emptyMarkGrid());
  const [tool, setTool] = useState<"fill" | "cross">("fill");
  const [score, setScore] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [result, setResult] = useState<PuzzleResultOverlay | null>(null);
  const bestSavedRef = useRef(0);

  const puzzle = PUZZLES[puzzleIdx % PUZZLES.length];
  const rowClues = puzzle.grid.map((row) => computeClues(row));
  const colClues = Array.from({ length: 5 }, (_, c) =>
    computeClues(puzzle.grid.map((row) => row[c]))
  );

  const checkSolved = (m: (0 | 1 | 2)[][], target: number[][]): boolean => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const filled = m[r][c] === 1 ? 1 : 0;
        if (filled !== target[r][c]) return false;
      }
    }
    return true;
  };

  const saveScore = useCallback(
    async (newScore: number, count: number) => {
      const clean = clampGameScore("nonogram", newScore);
      if (clean <= bestSavedRef.current) return false;
      bestSavedRef.current = clean;
      const res = await recordSoloGameResult(
        player,
        {
          game: "nonogram",
          score: clean,
          won: true,
          modeLabel: `${count} Piksel Desen Çözüldü`,
        },
        allPlayers
      );
      return res.isNewPersonalBest;
    },
    [player, allPlayers]
  );

  const handleCellClick = async (r: number, c: number) => {
    if (result) return;
    sound.playClick();
    const next = marks.map((row) => [...row]);
    if (tool === "fill") {
      next[r][c] = next[r][c] === 1 ? 0 : 1;
    } else {
      next[r][c] = next[r][c] === 2 ? 0 : 2;
    }
    setMarks(next);

    if (checkSolved(next, puzzle.grid)) {
      const nextSolved = solvedCount + 1;
      const nextScore = score + 850 + nextSolved * 150;
      setSolvedCount(nextSolved);
      setScore(nextScore);
      sound.playVictory();
      try {
        confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
      } catch {}

      const isNewBest = await saveScore(nextScore, nextSolved);

      if (nextSolved >= PUZZLES.length) {
        setResult({
          won: true,
          title: "Tüm Piksel Desenler Çözüldü!",
          subtitle: `${PUZZLES.length} Nonogram bulmacasının tamamını tamamladın!`,
          score: clampGameScore("nonogram", nextScore),
          isNewBest,
        });
      } else {
        window.setTimeout(() => {
          setPuzzleIdx((idx) => idx + 1);
          setMarks(emptyMarkGrid());
        }, 650);
      }
    }
  };

  const handleReset = () => {
    setPuzzleIdx(0);
    setMarks(emptyMarkGrid());
    setScore(0);
    setSolvedCount(0);
    setResult(null);
  };

  return (
    <SoloPuzzleShell
      gameKey="nonogram"
      player={player}
      score={score}
      statusText={`Desen ${solvedCount + 1}/${PUZZLES.length} — Satır ve sütun sayılarına göre kareleri boya!`}
      stats={[
        {
          label: "Çözülen",
          value: `${solvedCount}/${PUZZLES.length}`,
          accentClass: "text-fuchsia-300",
        },
      ]}
      result={result}
      onBackToHub={onBackToHub}
      onRequestNewGameWithGate={onRequestNewGameWithGate}
      onPlayAgain={handleReset}
    >
      {/* Boya / Çarpı Modu */}
      <div className="mb-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setTool("fill");
          }}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-black transition cursor-pointer ${
            tool === "fill"
              ? "border-fuchsia-400 bg-fuchsia-500/25 text-white"
              : "border-white/10 bg-slate-900 text-slate-400"
          }`}
        >
          <Paintbrush className="h-3.5 w-3.5" /> Boya
        </button>
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setTool("cross");
          }}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-black transition cursor-pointer ${
            tool === "cross"
              ? "border-rose-400 bg-rose-500/25 text-rose-100"
              : "border-white/10 bg-slate-900 text-slate-400"
          }`}
        >
          <X className="h-3.5 w-3.5" /> Boş (×) İşaretle
        </button>
      </div>

      {/* 5x5 Nonogram Tablosu */}
      <div className="rounded-3xl border border-white/15 bg-slate-900/90 p-3 sm:p-4 shadow-inner">
        {/* Sütun İpuçları */}
        <div className="grid grid-cols-[54px_repeat(5,48px)] sm:grid-cols-[62px_repeat(5,56px)] gap-1.5 mb-1.5 items-end">
          <div className="flex items-center justify-center text-lg">🖼️</div>
          {colClues.map((clues, cIdx) => (
            <div
              key={cIdx}
              className="flex flex-col items-center justify-end rounded-lg bg-slate-950/70 py-1 text-xs font-black text-cyan-300 leading-tight min-h-[42px]"
            >
              {clues.map((n, i) => (
                <span key={i}>{n}</span>
              ))}
            </div>
          ))}
        </div>

        {/* Satırlar */}
        <div className="space-y-1.5">
          {rowClues.map((clues, r) => (
            <div
              key={r}
              className="grid grid-cols-[54px_repeat(5,48px)] sm:grid-cols-[62px_repeat(5,56px)] gap-1.5 items-center"
            >
              <div className="flex h-12 sm:h-14 items-center justify-end gap-1.5 rounded-lg bg-slate-950/70 px-2 text-xs font-black text-amber-300">
                {clues.map((n, i) => (
                  <span key={i}>{n}</span>
                ))}
              </div>
              {Array.from({ length: 5 }).map((_, c) => {
                const st = marks[r][c];
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => void handleCellClick(r, c)}
                    className={`flex h-12 sm:h-14 items-center justify-center rounded-xl border-2 text-lg font-black transition active:scale-90 cursor-pointer ${
                      st === 1
                        ? christmasEnabled
                          ? "border-amber-200 bg-gradient-to-br from-rose-500 via-red-600 to-emerald-600 text-white shadow-[0_0_14px_rgba(244,63,94,0.55)]"
                          : "border-fuchsia-300 bg-gradient-to-br from-fuchsia-500 to-purple-600 text-white shadow-[0_0_12px_rgba(217,70,239,0.55)]"
                        : st === 2
                        ? "border-white/10 bg-slate-950/80 text-rose-400"
                        : "border-white/15 bg-slate-800/80 hover:bg-slate-700"
                    }`}
                  >
                    {st === 2 ? "×" : st === 1 && christmasEnabled ? "❄️" : ""}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </SoloPuzzleShell>
  );
}
