"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import confetti from "canvas-confetti";
import { clampGameScore, recordSoloGameResult } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { useChristmasTheme } from "@/lib/christmasTheme";
import SoloPuzzleShell, {
  type PuzzleResultOverlay,
  type SoloPuzzleCommonProps,
} from "./SoloPuzzleShell";

const SOLVED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0];

function isSolved(tiles: number[]): boolean {
  return tiles.every((v, i) => v === SOLVED[i]);
}

function getAdjacentIndices(zeroIdx: number): number[] {
  const r = Math.floor(zeroIdx / 4);
  const c = zeroIdx % 4;
  const adj: number[] = [];
  if (r > 0) adj.push((r - 1) * 4 + c);
  if (r < 3) adj.push((r + 1) * 4 + c);
  if (c > 0) adj.push(r * 4 + (c - 1));
  if (c < 3) adj.push(r * 4 + (c + 1));
  return adj;
}

// %100 çözülebilir garantili karıştırma (çözülmüş halden geriye geçerli hamleler)
function createSolvableBoard(): number[] {
  const arr = [...SOLVED];
  let zeroIdx = 15;
  let lastZero = -1;
  for (let step = 0; step < 90; step++) {
    const neighbors = getAdjacentIndices(zeroIdx).filter((n) => n !== lastZero);
    const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
    arr[zeroIdx] = arr[pick];
    arr[pick] = 0;
    lastZero = zeroIdx;
    zeroIdx = pick;
  }
  if (isSolved(arr)) return createSolvableBoard();
  return arr;
}

export default function Sliding15View({
  player,
  allPlayers,
  onBackToHub,
  onRequestNewGameWithGate,
}: SoloPuzzleCommonProps) {
  const { christmasEnabled } = useChristmasTheme();
  const [tiles, setTiles] = useState<number[]>(() => createSolvableBoard());
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<PuzzleResultOverlay | null>(null);
  const submittedRef = useRef(false);

  useEffect(() => {
    if (moves === 0 || result) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [moves, result]);

  const finishWin = useCallback(
    async (totalMoves: number) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      const rawScore = Math.max(1200, 5000 - totalMoves * 18 - elapsedSec * 6);
      const clean = clampGameScore("sliding15", rawScore);
      setScore(clean);
      sound.playVictory();
      try {
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
      } catch {}
      const res = await recordSoloGameResult(
        player,
        {
          game: "sliding15",
          score: clean,
          won: true,
          durationSec: elapsedSec,
          modeLabel: `${totalMoves} Hamle • ${elapsedSec}s`,
        },
        allPlayers
      );
      setResult({
        won: true,
        title: "15-Taş Tamamlandı!",
        subtitle: `${totalMoves} hamlede ve ${elapsedSec} saniyede çözdün!`,
        score: clean,
        isNewBest: res.isNewPersonalBest,
      });
    },
    [elapsedSec, player, allPlayers]
  );

  const handleTileTap = (idx: number) => {
    if (result) return;
    const zeroIdx = tiles.indexOf(0);
    if (!getAdjacentIndices(zeroIdx).includes(idx)) {
      sound.playInvalid();
      return;
    }
    sound.playClick();
    const next = [...tiles];
    next[zeroIdx] = next[idx];
    next[idx] = 0;
    const nextMoves = moves + 1;
    setTiles(next);
    setMoves(nextMoves);

    const correctCount = next.filter((v, i) => v !== 0 && v === i + 1).length;
    setScore(correctCount * 120);

    if (isSolved(next)) {
      void finishWin(nextMoves);
    }
  };

  const handleReset = () => {
    submittedRef.current = false;
    setTiles(createSolvableBoard());
    setMoves(0);
    setElapsedSec(0);
    setScore(0);
    setResult(null);
  };

  return (
    <SoloPuzzleShell
      gameKey="sliding15"
      player={player}
      score={score}
      statusText="Boş karenin yanındaki taşlara dokunarak 1'den 15'e sırala!"
      stats={[
        { label: "Hamle", value: moves, accentClass: "text-sky-300" },
        { label: "Süre", value: `${elapsedSec}s`, accentClass: "text-cyan-300" },
      ]}
      result={result}
      onBackToHub={onBackToHub}
      onRequestNewGameWithGate={onRequestNewGameWithGate}
      onPlayAgain={handleReset}
    >
      <div className="grid w-full max-w-[340px] sm:max-w-[380px] aspect-square grid-cols-4 gap-2 sm:gap-2.5 rounded-3xl border border-white/15 bg-slate-900/90 p-2.5 sm:p-3 shadow-inner">
        {tiles.map((val, idx) => {
          const isInPlace = val !== 0 && val === idx + 1;
          return (
            <button
              key={idx}
              type="button"
              disabled={val === 0}
              onClick={() => handleTileTap(idx)}
              className={`flex items-center justify-center rounded-2xl border-2 text-2xl sm:text-3xl font-black tabular-nums transition active:scale-95 ${
                val === 0
                  ? "border-dashed border-white/10 bg-slate-950/60 cursor-default"
                  : isInPlace
                  ? "border-emerald-400/70 bg-gradient-to-br from-emerald-500/35 to-teal-700/50 text-emerald-100 shadow-[0_0_14px_rgba(16,185,129,0.3)] cursor-pointer"
                  : christmasEnabled
                  ? "border-rose-400/50 bg-gradient-to-br from-rose-600/35 via-red-800/40 to-sky-900/45 text-white hover:border-amber-300 cursor-pointer"
                  : "border-sky-400/45 bg-gradient-to-br from-sky-500/25 to-indigo-700/45 text-white hover:border-sky-300 cursor-pointer"
              }`}
            >
              {val > 0 ? val : ""}
            </button>
          );
        })}
      </div>
    </SoloPuzzleShell>
  );
}
