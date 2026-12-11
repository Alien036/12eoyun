"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import confetti from "canvas-confetti";
import { Play } from "lucide-react";
import { clampGameScore, recordSoloGameResult } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { useChristmasTheme } from "@/lib/christmasTheme";
import SoloPuzzleShell, {
  type PuzzleResultOverlay,
  type SoloPuzzleCommonProps,
} from "./SoloPuzzleShell";

const PADS = [
  {
    id: 0,
    label: "Yeşil",
    freq: 329.63,
    idle: "bg-emerald-600/35 border-emerald-400/50",
    lit: "bg-emerald-400 border-white shadow-[0_0_32px_rgba(52,211,153,0.95)] scale-[1.03]",
  },
  {
    id: 1,
    label: "Kırmızı",
    freq: 440,
    idle: "bg-rose-600/35 border-rose-400/50",
    lit: "bg-rose-400 border-white shadow-[0_0_32px_rgba(251,113,133,0.95)] scale-[1.03]",
  },
  {
    id: 2,
    label: "Sarı",
    freq: 554.37,
    idle: "bg-amber-500/35 border-amber-400/50",
    lit: "bg-amber-300 border-white shadow-[0_0_32px_rgba(252,211,77,0.95)] scale-[1.03]",
  },
  {
    id: 3,
    label: "Mavi",
    freq: 659.25,
    idle: "bg-sky-600/35 border-sky-400/50",
    lit: "bg-sky-400 border-white shadow-[0_0_32px_rgba(56,189,248,0.95)] scale-[1.03]",
  },
];

function playTone(freq: number, durationMs = 240) {
  if (typeof window === "undefined" || sound.isMuted()) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      ctx.currentTime + durationMs / 1000
    );
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
    setTimeout(() => void ctx.close().catch(() => {}), durationMs + 60);
  } catch {}
}

export default function SimonSaysView({
  player,
  allPlayers,
  onBackToHub,
  onRequestNewGameWithGate,
}: SoloPuzzleCommonProps) {
  const { christmasEnabled } = useChristmasTheme();
  const [sequence, setSequence] = useState<number[]>([]);
  const [phase, setPhase] = useState<"idle" | "showing" | "input" | "over">("idle");
  const [litPad, setLitPad] = useState<number | null>(null);
  const [inputIdx, setInputIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<PuzzleResultOverlay | null>(null);
  const timersRef = useRef<number[]>([]);
  const submittedRef = useRef(false);

  const clearTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const playSequence = useCallback((seq: number[]) => {
    clearTimers();
    setPhase("showing");
    setInputIdx(0);
    const stepMs = Math.max(360, 620 - seq.length * 18);

    seq.forEach((padId, i) => {
      const t1 = window.setTimeout(() => {
        setLitPad(padId);
        playTone(PADS[padId].freq, Math.round(stepMs * 0.6));
      }, 350 + i * stepMs);
      const t2 = window.setTimeout(() => {
        setLitPad(null);
      }, 350 + i * stepMs + Math.round(stepMs * 0.62));
      timersRef.current.push(t1, t2);
    });

    const tEnd = window.setTimeout(() => {
      setLitPad(null);
      setPhase("input");
    }, 350 + seq.length * stepMs + 80);
    timersRef.current.push(tEnd);
  }, []);

  const startGame = () => {
    submittedRef.current = false;
    setResult(null);
    setScore(0);
    const first = [Math.floor(Math.random() * 4)];
    setSequence(first);
    playSequence(first);
  };

  const finishGame = useCallback(
    async (finalScore: number, completedRounds: number) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setPhase("over");
      const clean = clampGameScore("simonSays", finalScore);
      const won = completedRounds >= 6;
      if (won) {
        sound.playVictory();
        try {
          confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
        } catch {}
      } else {
        sound.playGameOver();
      }
      const res = await recordSoloGameResult(
        player,
        {
          game: "simonSays",
          score: clean,
          won,
          modeLabel: `${completedRounds} Tur Hatırladı`,
        },
        allPlayers
      );
      setResult({
        won,
        title: won ? "Müthiş Hafıza!" : "Sıra Karıştı!",
        subtitle: `Toplam ${completedRounds} turu hatasız tekrar ettin!`,
        score: clean,
        isNewBest: res.isNewPersonalBest,
      });
    },
    [player, allPlayers]
  );

  const handlePadTap = (padId: number) => {
    if (phase !== "input") return;
    setLitPad(padId);
    playTone(PADS[padId].freq, 180);
    const t = window.setTimeout(() => setLitPad(null), 180);
    timersRef.current.push(t);

    if (sequence[inputIdx] !== padId) {
      sound.playInvalid();
      void finishGame(score, Math.max(0, sequence.length - 1));
      return;
    }

    const nextIdx = inputIdx + 1;
    if (nextIdx >= sequence.length) {
      const gained = 250 + sequence.length * 140;
      const nextScore = score + gained;
      setScore(nextScore);
      const nextSeq = [...sequence, Math.floor(Math.random() * 4)];
      setSequence(nextSeq);
      const tNext = window.setTimeout(() => playSequence(nextSeq), 550);
      timersRef.current.push(tNext);
    } else {
      setInputIdx(nextIdx);
    }
  };

  return (
    <SoloPuzzleShell
      gameKey="simonSays"
      player={player}
      score={score}
      statusText={
        phase === "idle"
          ? "Başla butonuna dokun ve yanan renk sırasını dikkatle izle!"
          : phase === "showing"
          ? "👀 İzle ve sırayı aklında tut..."
          : phase === "input"
          ? `🎯 Sıra sende! (${inputIdx}/${sequence.length})`
          : "Oyun bitti!"
      }
      stats={[
        {
          label: "Tur",
          value: sequence.length,
          accentClass: "text-violet-300",
        },
      ]}
      result={result}
      onBackToHub={onBackToHub}
      onRequestNewGameWithGate={onRequestNewGameWithGate}
      onPlayAgain={startGame}
    >
      <div className="grid w-full max-w-[320px] sm:max-w-[360px] aspect-square grid-cols-2 gap-3 rounded-3xl border border-white/15 bg-slate-900/90 p-3.5 shadow-inner">
        {PADS.map((pad) => {
          const isLit = litPad === pad.id;
          return (
            <button
              key={pad.id}
              type="button"
              disabled={phase !== "input"}
              onClick={() => handlePadTap(pad.id)}
              className={`flex flex-col items-center justify-center rounded-2xl border-2 text-sm font-black text-white transition-all duration-100 cursor-pointer disabled:cursor-default ${
                isLit ? pad.lit : pad.idle
              }`}
            >
              <span className="text-2xl mb-1">
                {christmasEnabled
                  ? ["🎄", "🎅", "⭐", "❄️"][pad.id]
                  : "🎵"}
              </span>
              <span>{pad.label}</span>
            </button>
          );
        })}
      </div>

      {phase === "idle" && (
        <button
          type="button"
          onClick={startGame}
          className="mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-600 px-6 text-sm font-black text-white shadow-lg hover:brightness-110 transition cursor-pointer"
        >
          <Play className="h-4 w-4 fill-current" /> Diziyi Başlat
        </button>
      )}
    </SoloPuzzleShell>
  );
}
