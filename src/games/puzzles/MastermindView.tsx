"use client";

import React, { useState, useCallback, useRef } from "react";
import confetti from "canvas-confetti";
import { Check, Delete } from "lucide-react";
import { clampGameScore, recordSoloGameResult } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import SoloPuzzleShell, {
  type PuzzleResultOverlay,
  type SoloPuzzleCommonProps,
} from "./SoloPuzzleShell";

const COLORS = [
  { key: 0, name: "Kırmızı", bg: "bg-rose-500", ring: "ring-rose-300" },
  { key: 1, name: "Mavi", bg: "bg-sky-500", ring: "ring-sky-300" },
  { key: 2, name: "Yeşil", bg: "bg-emerald-500", ring: "ring-emerald-300" },
  { key: 3, name: "Sarı", bg: "bg-amber-400", ring: "ring-amber-200" },
  { key: 4, name: "Mor", bg: "bg-fuchsia-500", ring: "ring-fuchsia-300" },
  { key: 5, name: "Turuncu", bg: "bg-orange-500", ring: "ring-orange-300" },
];

const MAX_TRIES = 10;

function generateSecret(): number[] {
  return Array.from({ length: 4 }, () => Math.floor(Math.random() * COLORS.length));
}

function evaluateCode(guess: number[], secret: number[]): { exact: number; misplaced: number } {
  let exact = 0;
  const gRemain: number[] = [];
  const sRemain: number[] = [];
  for (let i = 0; i < 4; i++) {
    if (guess[i] === secret[i]) exact++;
    else {
      gRemain.push(guess[i]);
      sRemain.push(secret[i]);
    }
  }
  let misplaced = 0;
  for (const g of gRemain) {
    const idx = sRemain.indexOf(g);
    if (idx !== -1) {
      misplaced++;
      sRemain.splice(idx, 1);
    }
  }
  return { exact, misplaced };
}

interface GuessRow {
  code: number[];
  exact: number;
  misplaced: number;
}

export default function MastermindView({
  player,
  allPlayers,
  onBackToHub,
  onRequestNewGameWithGate,
}: SoloPuzzleCommonProps) {
  const [secret, setSecret] = useState<number[]>(() => generateSecret());
  const [rows, setRows] = useState<GuessRow[]>([]);
  const [draft, setDraft] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<PuzzleResultOverlay | null>(null);
  const submittedRef = useRef(false);

  const finishGame = useCallback(
    async (won: boolean, tries: number) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      const rawScore = won ? Math.max(1200, 5200 - (tries - 1) * 420) : 300;
      const clean = clampGameScore("mastermind", rawScore);
      setScore(clean);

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
          game: "mastermind",
          score: clean,
          won,
          modeLabel: won ? `${tries}/${MAX_TRIES} Denemede Kırdı` : "Şifre Kırılamadı",
        },
        allPlayers
      );
      setResult({
        won,
        title: won ? "Kasa Şifresi Kırıldı!" : "Deneme Hakkı Bitti!",
        subtitle: won
          ? `${tries}. denemede 4/4 tam isabet yakaladın!`
          : "Şifreyi bu sefer çözemedin, tekrar dene!",
        score: clean,
        isNewBest: res.isNewPersonalBest,
      });
    },
    [player, allPlayers]
  );

  const handleSubmit = () => {
    if (result || draft.length !== 4) {
      sound.playInvalid();
      return;
    }
    sound.playClick();
    const ev = evaluateCode(draft, secret);
    const nextRows = [...rows, { code: draft, ...ev }];
    setRows(nextRows);
    setDraft([]);

    if (ev.exact === 4) {
      void finishGame(true, nextRows.length);
    } else if (nextRows.length >= MAX_TRIES) {
      void finishGame(false, MAX_TRIES);
    }
  };

  const handleReset = () => {
    submittedRef.current = false;
    setSecret(generateSecret());
    setRows([]);
    setDraft([]);
    setScore(0);
    setResult(null);
  };

  return (
    <SoloPuzzleShell
      gameKey="mastermind"
      player={player}
      score={score}
      statusText="🟢 Doğru renk + doğru yer • 🟡 Doğru renk + yanlış yer"
      stats={[
        {
          label: "Deneme",
          value: `${rows.length}/${MAX_TRIES}`,
          accentClass: "text-cyan-300",
        },
      ]}
      result={result}
      onBackToHub={onBackToHub}
      onRequestNewGameWithGate={onRequestNewGameWithGate}
      onPlayAgain={handleReset}
    >
      {/* Geçmiş Tahminler */}
      <div className="w-full max-w-sm space-y-1.5 max-h-[260px] sm:max-h-[300px] overflow-y-auto pr-1">
        {rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-slate-900/50 py-6 text-center text-xs text-slate-400">
            Alttaki 6 renkten 4 tanesini seçip ilk tahminini gönder!
          </div>
        ) : (
          rows.map((row, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/85 px-3 py-2"
            >
              <span className="text-[11px] font-black text-slate-400 w-6">
                #{idx + 1}
              </span>
              <div className="flex items-center gap-2">
                {row.code.map((cIdx, i) => (
                  <span
                    key={i}
                    className={`h-7 w-7 rounded-full border-2 border-white/40 ${COLORS[cIdx].bg}`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1 min-w-[76px] justify-end">
                {Array.from({ length: row.exact }).map((_, i) => (
                  <span key={`e-${i}`} className="text-xs">🟢</span>
                ))}
                {Array.from({ length: row.misplaced }).map((_, i) => (
                  <span key={`m-${i}`} className="text-xs">🟡</span>
                ))}
                {row.exact === 0 && row.misplaced === 0 && (
                  <span className="text-[10px] font-bold text-slate-500">Yok</span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Aktif Taslak Satırı */}
      <div className="mt-3 flex w-full max-w-sm items-center justify-between rounded-2xl border border-cyan-400/35 bg-slate-900 px-3 py-2.5">
        <div className="flex items-center gap-2">
          {[0, 1, 2, 3].map((slot) => {
            const cIdx = draft[slot];
            return (
              <div
                key={slot}
                className={`h-9 w-9 rounded-full border-2 transition ${
                  cIdx !== undefined
                    ? `border-white ${COLORS[cIdx].bg} ring-2 ${COLORS[cIdx].ring}`
                    : "border-dashed border-white/25 bg-slate-950"
                }`}
              />
            );
          })}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDraft((prev) => prev.slice(0, -1))}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-slate-800 text-slate-300 hover:bg-slate-700 cursor-pointer"
          >
            <Delete className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={draft.length !== 4}
            onClick={handleSubmit}
            className="inline-flex h-10 items-center gap-1 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 px-3.5 text-xs font-black text-white disabled:opacity-40 cursor-pointer"
          >
            <Check className="h-4 w-4" /> Dene
          </button>
        </div>
      </div>

      {/* 6 Renk Paleti */}
      <div className="mt-2.5 grid w-full max-w-sm grid-cols-6 gap-2">
        {COLORS.map((col) => (
          <button
            key={col.key}
            type="button"
            disabled={draft.length >= 4 || Boolean(result)}
            onClick={() => {
              sound.playClick();
              setDraft((prev) => (prev.length < 4 ? [...prev, col.key] : prev));
            }}
            title={col.name}
            className={`flex h-11 items-center justify-center rounded-xl border-2 border-white/30 ${col.bg} shadow active:scale-90 transition disabled:opacity-40 cursor-pointer`}
          />
        ))}
      </div>
    </SoloPuzzleShell>
  );
}
