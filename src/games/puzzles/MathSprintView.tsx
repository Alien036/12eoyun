"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import confetti from "canvas-confetti";
import { Play } from "lucide-react";
import { clampGameScore, recordSoloGameResult } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import SoloPuzzleShell, {
  type PuzzleResultOverlay,
  type SoloPuzzleCommonProps,
} from "./SoloPuzzleShell";

interface MathQuestion {
  prompt: string;
  answer: number;
  choices: number[];
}

function generateQuestion(solvedCount: number): MathQuestion {
  const tier = solvedCount < 5 ? 1 : solvedCount < 12 ? 2 : 3;
  let a = 0;
  let b = 0;
  let op: "+" | "-" | "×" = "+";
  let answer = 0;

  if (tier === 1) {
    a = 3 + Math.floor(Math.random() * 18);
    b = 2 + Math.floor(Math.random() * 15);
    op = Math.random() < 0.6 ? "+" : "-";
    if (op === "-" && b > a) [a, b] = [b, a];
    answer = op === "+" ? a + b : a - b;
  } else if (tier === 2) {
    const roll = Math.random();
    if (roll < 0.4) {
      a = 12 + Math.floor(Math.random() * 35);
      b = 8 + Math.floor(Math.random() * 28);
      op = "+";
      answer = a + b;
    } else if (roll < 0.7) {
      a = 20 + Math.floor(Math.random() * 45);
      b = 7 + Math.floor(Math.random() * 25);
      if (b > a) [a, b] = [b, a];
      op = "-";
      answer = a - b;
    } else {
      a = 3 + Math.floor(Math.random() * 9);
      b = 3 + Math.floor(Math.random() * 9);
      op = "×";
      answer = a * b;
    }
  } else {
    const roll = Math.random();
    if (roll < 0.5) {
      a = 6 + Math.floor(Math.random() * 12);
      b = 4 + Math.floor(Math.random() * 11);
      op = "×";
      answer = a * b;
    } else {
      a = 30 + Math.floor(Math.random() * 65);
      b = 15 + Math.floor(Math.random() * 45);
      op = Math.random() < 0.5 ? "+" : "-";
      if (op === "-" && b > a) [a, b] = [b, a];
      answer = op === "+" ? a + b : a - b;
    }
  }

  const choiceSet = new Set<number>([answer]);
  while (choiceSet.size < 4) {
    const delta =
      (Math.random() < 0.5 ? -1 : 1) *
      ([1, 2, 3, 4, 5, 10][Math.floor(Math.random() * 6)]);
    const wrong = Math.max(0, answer + delta);
    if (wrong !== answer) choiceSet.add(wrong);
  }
  const choices = Array.from(choiceSet).sort(() => Math.random() - 0.5);
  return { prompt: `${a} ${op} ${b} = ?`, answer, choices };
}

export default function MathSprintView({
  player,
  allPlayers,
  onBackToHub,
  onRequestNewGameWithGate,
}: SoloPuzzleCommonProps) {
  const [running, setRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [question, setQuestion] = useState<MathQuestion>(() => generateQuestion(0));
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [feedback, setFeedback] = useState<"none" | "ok" | "bad">("none");
  const [result, setResult] = useState<PuzzleResultOverlay | null>(null);
  const submittedRef = useRef(false);
  const scoreRef = useRef(0);
  const correctRef = useRef(0);

  scoreRef.current = score;
  correctRef.current = correctCount;

  const finishSprint = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setRunning(false);
    const clean = clampGameScore("mathSprint", scoreRef.current);
    const won = correctRef.current >= 10;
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
        game: "mathSprint",
        score: clean,
        won,
        modeLabel: `${correctRef.current} Doğru Cevap`,
      },
      allPlayers
    );
    setResult({
      won,
      title: won ? "Süper Zihin Hızı!" : "Süre Doldu!",
      subtitle: `60 saniyede ${correctRef.current} soruyu doğru çözdün!`,
      score: clean,
      isNewBest: res.isNewPersonalBest,
    });
  }, [player, allPlayers]);

  useEffect(() => {
    if (!running || result) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          void finishSprint();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, result, finishSprint]);

  const startSprint = () => {
    submittedRef.current = false;
    setRunning(true);
    setTimeLeft(60);
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    setFeedback("none");
    setResult(null);
    setQuestion(generateQuestion(0));
  };

  const handleAnswer = (val: number) => {
    if (!running || result) return;
    if (val === question.answer) {
      sound.playClick();
      const nextStreak = streak + 1;
      const mult = Math.min(4, 1 + Math.floor(nextStreak / 3));
      const nextCorrect = correctCount + 1;
      setStreak(nextStreak);
      setCorrectCount(nextCorrect);
      setScore((s) => s + 120 * mult);
      if (nextStreak % 5 === 0) {
        setTimeLeft((t) => Math.min(60, t + 2));
      }
      setFeedback("ok");
      setQuestion(generateQuestion(nextCorrect));
    } else {
      sound.playInvalid();
      setStreak(0);
      setFeedback("bad");
    }
    window.setTimeout(() => setFeedback("none"), 220);
  };

  const mult = Math.min(4, 1 + Math.floor(streak / 3));

  return (
    <SoloPuzzleShell
      gameKey="mathSprint"
      player={player}
      score={score}
      statusText={
        running
          ? "Üst üste doğru bilerek ×4 kombo çarpanı ve +2 sn bonus kazan!"
          : "60 saniyede en fazla doğru cevabı ver!"
      }
      stats={[
        {
          label: "Süre",
          value: `${timeLeft}s`,
          accentClass: timeLeft <= 10 ? "text-rose-400" : "text-orange-300",
        },
        { label: "Seri", value: `${streak} (×${mult})`, accentClass: "text-amber-300" },
        { label: "Doğru", value: correctCount, accentClass: "text-emerald-300" },
      ]}
      result={result}
      onBackToHub={onBackToHub}
      onRequestNewGameWithGate={onRequestNewGameWithGate}
      onPlayAgain={startSprint}
    >
      {!running && !result ? (
        <div className="flex flex-col items-center gap-4 text-center py-6">
          <div className="text-5xl">⚡</div>
          <p className="max-w-xs text-sm font-bold text-slate-300">
            Hazır olduğunda başla! 60 saniye boyunca hızlı toplama, çıkarma ve çarpma soruları gelecek.
          </p>
          <button
            type="button"
            onClick={startSprint}
            className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 px-8 text-base font-black text-slate-950 shadow-lg hover:brightness-110 transition cursor-pointer"
          >
            <Play className="h-5 w-5 fill-current" /> 60 Saniyeyi Başlat!
          </button>
        </div>
      ) : (
        <div className="w-full max-w-md space-y-4">
          <div
            className={`rounded-3xl border-2 py-8 px-4 text-center transition-colors ${
              feedback === "ok"
                ? "border-emerald-400 bg-emerald-500/20"
                : feedback === "bad"
                ? "border-rose-500 bg-rose-500/20"
                : "border-orange-400/40 bg-slate-900/90"
            }`}
          >
            <div className="text-4xl sm:text-5xl font-black tracking-tight text-white tabular-nums">
              {question.prompt}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {question.choices.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => handleAnswer(ch)}
                className="min-h-[68px] rounded-2xl border-2 border-white/15 bg-slate-900 hover:border-orange-400 hover:bg-slate-800 text-2xl sm:text-3xl font-black text-white tabular-nums active:scale-95 transition cursor-pointer"
              >
                {ch}
              </button>
            ))}
          </div>
        </div>
      )}
    </SoloPuzzleShell>
  );
}
