"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import confetti from "canvas-confetti";
import { Flag, Pickaxe } from "lucide-react";
import { clampGameScore, recordSoloGameResult } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { useChristmasTheme } from "@/lib/christmasTheme";
import SoloPuzzleShell, {
  type PuzzleResultOverlay,
  type SoloPuzzleCommonProps,
} from "./SoloPuzzleShell";

const SIZE = 9;
const MINES_COUNT = 10;

interface Cell {
  mine: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
}

function createEmptyBoard(): Cell[][] {
  return Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => ({
      mine: false,
      revealed: false,
      flagged: false,
      adjacent: 0,
    }))
  );
}

function populateMines(safeR: number, safeC: number): Cell[][] {
  const board = createEmptyBoard();
  let placed = 0;
  while (placed < MINES_COUNT) {
    const r = Math.floor(Math.random() * SIZE);
    const c = Math.floor(Math.random() * SIZE);
    if (board[r][c].mine) continue;
    if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
    board[r][c].mine = true;
    placed++;
  }
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c].mine) continue;
      let cnt = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && board[nr][nc].mine) {
            cnt++;
          }
        }
      }
      board[r][c].adjacent = cnt;
    }
  }
  return board;
}

const NUM_COLORS: Record<number, string> = {
  1: "text-cyan-300",
  2: "text-emerald-300",
  3: "text-rose-400",
  4: "text-indigo-300",
  5: "text-amber-300",
  6: "text-teal-300",
  7: "text-fuchsia-300",
  8: "text-white",
};

export default function MinesweeperView({
  player,
  allPlayers,
  onBackToHub,
  onRequestNewGameWithGate,
}: SoloPuzzleCommonProps) {
  const { christmasEnabled } = useChristmasTheme();
  const [board, setBoard] = useState<Cell[][]>(() => createEmptyBoard());
  const [started, setStarted] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<PuzzleResultOverlay | null>(null);
  const submittedRef = useRef(false);

  useEffect(() => {
    if (!started || result) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [started, result]);

  const finishGame = useCallback(
    async (won: boolean, safeOpened: number) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      const rawScore = won
        ? Math.max(1500, 4200 - elapsedSec * 15)
        : safeOpened * 25;
      const clean = clampGameScore("minesweeper", rawScore);
      setScore(clean);

      if (won) {
        sound.playVictory();
        try {
          confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
        } catch {}
      } else {
        sound.playGameOver();
      }

      const res = await recordSoloGameResult(
        player,
        {
          game: "minesweeper",
          score: clean,
          won,
          durationSec: elapsedSec,
        },
        allPlayers
      );
      setResult({
        won,
        title: won ? "Tarla Temizlendi!" : "Mayına Bastın!",
        subtitle: won
          ? `${elapsedSec} saniyede tüm güvenli kareleri açtın!`
          : `${safeOpened} güvenli kare açabildin.`,
        score: clean,
        isNewBest: res.isNewPersonalBest,
      });
    },
    [elapsedSec, player, allPlayers]
  );

  const toggleFlag = (r: number, c: number) => {
    if (result || !started) return;
    setBoard((prev) => {
      if (prev[r][c].revealed) return prev;
      sound.playClick();
      const next = prev.map((row) => row.map((cell) => ({ ...cell })));
      next[r][c].flagged = !next[r][c].flagged;
      return next;
    });
  };

  const handleCellClick = (r: number, c: number) => {
    if (result) return;
    if (flagMode && started) {
      toggleFlag(r, c);
      return;
    }

    let current = started ? board.map((row) => row.map((cell) => ({ ...cell }))) : populateMines(r, c);
    if (!started) setStarted(true);

    const target = current[r][c];
    if (target.revealed || target.flagged) return;

    if (target.mine) {
      // Tüm mayınları göster
      current = current.map((row) =>
        row.map((cell) => (cell.mine ? { ...cell, revealed: true } : cell))
      );
      setBoard(current);
      const safeOpened = current.flat().filter((x) => x.revealed && !x.mine).length;
      void finishGame(false, safeOpened);
      return;
    }

    // Flood-fill açılış
    sound.playClick();
    const queue: [number, number][] = [[r, c]];
    while (queue.length > 0) {
      const [cr, cc] = queue.shift()!;
      const cell = current[cr][cc];
      if (cell.revealed || cell.flagged) continue;
      cell.revealed = true;
      if (cell.adjacent === 0) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (
              nr >= 0 &&
              nr < SIZE &&
              nc >= 0 &&
              nc < SIZE &&
              !current[nr][nc].revealed &&
              !current[nr][nc].mine
            ) {
              queue.push([nr, nc]);
            }
          }
        }
      }
    }

    const safeOpened = current.flat().filter((x) => x.revealed && !x.mine).length;
    setBoard(current);
    setScore(safeOpened * 35);

    if (safeOpened === SIZE * SIZE - MINES_COUNT) {
      void finishGame(true, safeOpened);
    }
  };

  const flagsUsed = board.flat().filter((c) => c.flagged).length;

  const handleReset = () => {
    submittedRef.current = false;
    setBoard(createEmptyBoard());
    setStarted(false);
    setFlagMode(false);
    setElapsedSec(0);
    setScore(0);
    setResult(null);
  };

  return (
    <SoloPuzzleShell
      gameKey="minesweeper"
      player={player}
      score={score}
      statusText="İlk tık her zaman güvenlidir! Bayrak moduyla mayınları işaretle."
      stats={[
        {
          label: "Mayın",
          value: Math.max(0, MINES_COUNT - flagsUsed),
          accentClass: "text-rose-300",
        },
        { label: "Süre", value: `${elapsedSec}s`, accentClass: "text-cyan-300" },
      ]}
      result={result}
      onBackToHub={onBackToHub}
      onRequestNewGameWithGate={onRequestNewGameWithGate}
      onPlayAgain={handleReset}
    >
      {/* Kaz / Bayrak Modu Seçici */}
      <div className="mb-2.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setFlagMode(false);
          }}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-black transition cursor-pointer ${
            !flagMode
              ? "border-cyan-400 bg-cyan-500/25 text-white"
              : "border-white/10 bg-slate-900 text-slate-400"
          }`}
        >
          <Pickaxe className="h-3.5 w-3.5" /> Kare Aç
        </button>
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setFlagMode(true);
          }}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-black transition cursor-pointer ${
            flagMode
              ? "border-rose-400 bg-rose-500/25 text-rose-100"
              : "border-white/10 bg-slate-900 text-slate-400"
          }`}
        >
          <Flag className="h-3.5 w-3.5" /> Bayrak Koy
        </button>
      </div>

      {/* 9x9 Tahta */}
      <div className="grid w-full max-w-[360px] sm:max-w-[400px] aspect-square grid-cols-9 gap-1 rounded-2xl border border-white/15 bg-slate-900/90 p-2 shadow-inner">
        {board.map((row, r) =>
          row.map((cell, c) => (
            <button
              key={`${r}-${c}`}
              type="button"
              onClick={() => handleCellClick(r, c)}
              onContextMenu={(e) => {
                e.preventDefault();
                toggleFlag(r, c);
              }}
              className={`flex items-center justify-center rounded-lg border text-sm sm:text-base font-black transition active:scale-95 cursor-pointer ${
                cell.revealed
                  ? cell.mine
                    ? "border-rose-400 bg-rose-600/80 text-white"
                    : "border-white/5 bg-slate-950/90"
                  : cell.flagged
                  ? "border-rose-400/60 bg-rose-500/20 text-rose-300"
                  : "border-white/15 bg-slate-800/90 hover:bg-slate-700"
              }`}
            >
              {cell.revealed ? (
                cell.mine ? (
                  christmasEnabled ? "🎁" : "💣"
                ) : cell.adjacent > 0 ? (
                  <span className={NUM_COLORS[cell.adjacent]}>
                    {cell.adjacent}
                  </span>
                ) : (
                  ""
                )
              ) : cell.flagged ? (
                christmasEnabled ? "🎄" : "🚩"
              ) : (
                ""
              )}
            </button>
          ))
        )}
      </div>
    </SoloPuzzleShell>
  );
}
