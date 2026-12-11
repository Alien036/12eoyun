"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import confetti from "canvas-confetti";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { clampGameScore, recordSoloGameResult } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import SoloPuzzleShell, {
  type PuzzleResultOverlay,
  type SoloPuzzleCommonProps,
} from "./SoloPuzzleShell";

type Grid = number[][];
type Dir = "up" | "down" | "left" | "right";

function emptyGrid(): Grid {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function spawnTile(grid: Grid): Grid {
  const empties: [number, number][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) empties.push([r, c]);
    }
  }
  if (empties.length === 0) return grid;
  const next = grid.map((row) => [...row]);
  const [r, c] = empties[Math.floor(Math.random() * empties.length)];
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function createInitialGrid(): Grid {
  return spawnTile(spawnTile(emptyGrid()));
}

function slideRowLeft(row: number[]): { row: number[]; gained: number; moved: boolean } {
  const nonZero = row.filter((v) => v !== 0);
  const merged: number[] = [];
  let gained = 0;
  for (let i = 0; i < nonZero.length; i++) {
    if (nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      gained += val;
      i++;
    } else {
      merged.push(nonZero[i]);
    }
  }
  while (merged.length < 4) merged.push(0);
  const moved = merged.some((v, idx) => v !== row[idx]);
  return { row: merged, gained, moved };
}

function rotateCW(g: Grid): Grid {
  const out = emptyGrid();
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      out[c][3 - r] = g[r][c];
    }
  }
  return out;
}

function applyMove(grid: Grid, dir: Dir): { next: Grid; gained: number; moved: boolean } {
  let work = grid.map((r) => [...r]);
  const rotCount = dir === "left" ? 0 : dir === "down" ? 1 : dir === "right" ? 2 : 3;
  for (let i = 0; i < rotCount; i++) work = rotateCW(work);

  let totalGained = 0;
  let anyMoved = false;
  const slid = work.map((row) => {
    const res = slideRowLeft(row);
    totalGained += res.gained;
    if (res.moved) anyMoved = true;
    return res.row;
  });

  let out = slid;
  for (let i = 0; i < (4 - rotCount) % 4; i++) out = rotateCW(out);
  return { next: out, gained: totalGained, moved: anyMoved };
}

function hasAnyMove(grid: Grid): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) return true;
      if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
      if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
    }
  }
  return false;
}

const TILE_STYLES: Record<number, string> = {
  0: "bg-slate-900/75 text-transparent border-white/5",
  2: "bg-slate-800 text-cyan-200 border-cyan-500/30",
  4: "bg-sky-900/90 text-sky-100 border-sky-400/45",
  8: "bg-indigo-600 text-white border-indigo-300/60 shadow-[0_0_12px_rgba(99,102,241,0.45)]",
  16: "bg-violet-600 text-white border-violet-300/60 shadow-[0_0_14px_rgba(139,92,246,0.45)]",
  32: "bg-fuchsia-600 text-white border-fuchsia-300/60 shadow-[0_0_14px_rgba(217,70,239,0.5)]",
  64: "bg-rose-600 text-white border-rose-300/70 shadow-[0_0_16px_rgba(244,63,94,0.55)]",
  128: "bg-amber-500 text-slate-950 border-amber-200 shadow-[0_0_18px_rgba(245,158,11,0.55)]",
  256: "bg-orange-500 text-white border-orange-200 shadow-[0_0_18px_rgba(249,115,22,0.6)]",
  512: "bg-emerald-500 text-slate-950 border-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.6)]",
  1024: "bg-cyan-400 text-slate-950 border-white shadow-[0_0_22px_rgba(34,211,238,0.75)]",
  2048: "bg-gradient-to-br from-amber-300 via-yellow-400 to-rose-400 text-slate-950 border-white shadow-[0_0_26px_rgba(251,191,36,0.9)]",
};

export default function Game2048View({
  player,
  allPlayers,
  onBackToHub,
  onRequestNewGameWithGate,
}: SoloPuzzleCommonProps) {
  const [grid, setGrid] = useState<Grid>(() => createInitialGrid());
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(0);
  const [reached2048, setReached2048] = useState(false);
  const [result, setResult] = useState<PuzzleResultOverlay | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const submittedRef = useRef(false);

  const maxTile = Math.max(...grid.flat());

  const finishGame = useCallback(
    async (finalScore: number, won: boolean, bestTile: number) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      const clean = clampGameScore("game2048", finalScore);
      if (won) {
        sound.playVictory();
        try {
          confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
        } catch {}
      } else {
        sound.playGameOver();
      }
      const res = await recordSoloGameResult(
        player,
        {
          game: "game2048",
          score: clean,
          won,
          modeLabel: `En Büyük Taş: ${bestTile}`,
        },
        allPlayers
      );
      setResult({
        won,
        title: won ? "2048'e Ulaştın!" : "Hamle Kalmadı!",
        subtitle: `En büyük taşın: ${bestTile} • ${moves} hamle`,
        score: clean,
        isNewBest: res.isNewPersonalBest,
      });
    },
    [player, allPlayers, moves]
  );

  const handleMove = useCallback(
    (dir: Dir) => {
      if (result) return;
      const { next, gained, moved } = applyMove(grid, dir);
      if (!moved) {
        sound.playInvalid();
        return;
      }
      sound.playClick();
      const withSpawn = spawnTile(next);
      const nextScore = score + gained;
      const bestTile = Math.max(...withSpawn.flat());
      setGrid(withSpawn);
      setScore(nextScore);
      setMoves((m) => m + 1);

      if (bestTile >= 2048 && !reached2048) {
        setReached2048(true);
        try {
          confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
        } catch {}
      }

      if (!hasAnyMove(withSpawn)) {
        void finishGame(nextScore, bestTile >= 2048, bestTile);
      }
    },
    [grid, score, result, reached2048, finishGame]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        e.preventDefault();
        handleMove("up");
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        e.preventDefault();
        handleMove("down");
      } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        handleMove("left");
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        handleMove("right");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleMove]);

  const handleReset = () => {
    submittedRef.current = false;
    setGrid(createInitialGrid());
    setScore(0);
    setMoves(0);
    setReached2048(false);
    setResult(null);
  };

  return (
    <SoloPuzzleShell
      gameKey="game2048"
      player={player}
      score={score}
      statusText={
        reached2048
          ? "🔥 2048'e ulaştın! Rekorunu büyütmeye devam et!"
          : "Parmağınla kaydır, ok tuşlarını veya alttaki yön tuşlarını kullan."
      }
      stats={[
        { label: "En Büyük", value: maxTile, accentClass: "text-amber-300" },
        { label: "Hamle", value: moves },
      ]}
      result={result}
      onBackToHub={onBackToHub}
      onRequestNewGameWithGate={onRequestNewGameWithGate}
      onPlayAgain={handleReset}
    >
      <div
        onPointerDown={(e) => {
          touchStartRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          if (!touchStartRef.current) return;
          const dx = e.clientX - touchStartRef.current.x;
          const dy = e.clientY - touchStartRef.current.y;
          touchStartRef.current = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            handleMove(dx > 0 ? "right" : "left");
          } else {
            handleMove(dy > 0 ? "down" : "up");
          }
        }}
        className="grid w-full max-w-[340px] sm:max-w-[380px] aspect-square grid-cols-4 gap-2 sm:gap-2.5 rounded-3xl border border-white/15 bg-slate-900/90 p-2.5 sm:p-3 shadow-inner touch-none"
      >
        {grid.flat().map((val, idx) => (
          <div
            key={idx}
            className={`flex items-center justify-center rounded-2xl border font-black tabular-nums transition-all duration-100 ${
              val >= 1024
                ? "text-xl sm:text-2xl"
                : val >= 128
                ? "text-2xl sm:text-3xl"
                : "text-2xl sm:text-4xl"
            } ${TILE_STYLES[val] ?? TILE_STYLES[2048]}`}
          >
            {val > 0 ? val : ""}
          </div>
        ))}
      </div>

      {/* Dokunmatik / Tablet Yön Tuşları */}
      <div className="mt-3 grid grid-cols-3 gap-2 w-44">
        <div />
        <button
          type="button"
          onClick={() => handleMove("up")}
          className="flex h-11 items-center justify-center rounded-xl border border-white/15 bg-slate-900 hover:bg-slate-800 text-cyan-300 active:scale-95 transition cursor-pointer"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
        <div />
        <button
          type="button"
          onClick={() => handleMove("left")}
          className="flex h-11 items-center justify-center rounded-xl border border-white/15 bg-slate-900 hover:bg-slate-800 text-cyan-300 active:scale-95 transition cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => handleMove("down")}
          className="flex h-11 items-center justify-center rounded-xl border border-white/15 bg-slate-900 hover:bg-slate-800 text-cyan-300 active:scale-95 transition cursor-pointer"
        >
          <ArrowDown className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => handleMove("right")}
          className="flex h-11 items-center justify-center rounded-xl border border-white/15 bg-slate-900 hover:bg-slate-800 text-cyan-300 active:scale-95 transition cursor-pointer"
        >
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </SoloPuzzleShell>
  );
}
