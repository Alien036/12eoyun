"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import confetti from "canvas-confetti";
import { Delete, CornerDownLeft } from "lucide-react";
import { clampGameScore, recordSoloGameResult } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import SoloPuzzleShell, {
  type PuzzleResultOverlay,
  type SoloPuzzleCommonProps,
} from "./SoloPuzzleShell";

// 5 harfli seçkin Türkçe kelime havuzu (ASCII-uyumlu büyük harf, hızlı klavye deneyimi)
const TR_WORDS_5 = [
  "KALEM", "KITAP", "DENIZ", "GUNES", "BULUT", "YAGMR", "ORMAN", "CICEK", "BAHAR", "KISLA",
  "MASAL", "ROMAN", "SIIR",  "MUZIK", "RESIM", "BILGI", "BILIM", "TARIH", "FIZIK", "KIMYA",
  "SINIF", "TAHTA", "DEFTR", "SILGI", "CANTA", "OKULU", "SINAV", "BASAR", "ZAFER", "OYUNU",
  "KARTL", "ASLAN", "KAPLN", "TILKI", "KARTN", "SAHIN", "YUNUS", "BALIK", "KOPRU", "SEHIR",
  "CADDE", "SOKAK", "LIMAN", "VAPUR", "TRENL", "UCAKL", "ROKET", "YILDZ", "GEZGN", "DUNYA",
  "ELMAS", "ALTIN", "GUMUS", "DEMIR", "BAKIR", "CELIK", "KRIST", "ATEST", "RUZGR", "FIRTN",
  "DALGA", "SAHIL", "KUMSL", "KAYAK", "DAGCI", "KAMPN", "CADIR", "FENER", "PUSUL", "HARIT",
  "SABAH", "AKSAM", "GECEY", "DAKIK", "SAATL", "ZAMAN", "HAFTA", "EYLUL", "NISAN", "MAYIS",
  "KASIM", "SUBAT", "EKIML", "EKMEK", "PEYNR", "ZEYTN", "BALIK", "KAHVE", "SEKER", "LIMON",
  "ARMUT", "KIRAZ", "VIŞNE", "KAVUN", "CEVIZ", "FINDI", "BADEM", "HURMA", "INCIR", "MANGO",
].filter((w) => /^[A-Z]{5}$/.test(w));

// Tam doğru 5 harfli Türkçe kelimeler
const CLEAN_WORDS_5 = Array.from(
  new Set([
    "KALEM", "KITAP", "DENIZ", "GUNES", "BULUT", "ORMAN", "CICEK", "BAHAR", "MASAL", "ROMAN",
    "MUZIK", "RESIM", "BILGI", "BILIM", "TARIH", "FIZIK", "KIMYA", "SINIF", "TAHTA", "SILGI",
    "CANTA", "SINAV", "ZAFER", "ASLAN", "TILKI", "SAHIN", "YUNUS", "BALIK", "KOPRU", "SEHIR",
    "CADDE", "SOKAK", "LIMAN", "VAPUR", "ROKET", "DUNYA", "ELMAS", "ALTIN", "GUMUS", "DEMIR",
    "BAKIR", "CELIK", "DALGA", "SAHIL", "KAYAK", "CADIR", "FENER", "SABAH", "AKSAM", "ZAMAN",
    "HAFTA", "EYLUL", "NISAN", "MAYIS", "KASIM", "SUBAT", "EKMEK", "KAHVE", "SEKER", "LIMON",
    "ARMUT", "KIRAZ", "KAVUN", "CEVIZ", "BADEM", "HURMA", "INCIR", "MANGO", "KILIT", "ANAHT",
    "PERDE", "KOLTK", "MASAJ", "TABLO", "LAMBA", "RADYO", "EKRAN", "KLAVY", "ROBOT", "LAZER",
    "METRO", "PAZAR", "HAVUZ", "PLAJI", "KULEM", "SARAY", "KALEI", "BAYRK", "SARKI", "TURKU",
    "HALAY", "HORON", "PIZZA", "PASTA", "CORBA", "PILAV", "KEBAP", "DONER", "AYRAN", "GAZOZ",
  ].filter((w) => w.length === 5 && !["ANAHT", "KOLTK", "KLAVY", "PLAJI", "KULEM", "KALEI", "BAYRK"].includes(w)))
);

const KEY_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "BACK"],
];

type LetterState = "correct" | "present" | "absent" | "empty";

function evaluateGuess(guess: string, target: string): LetterState[] {
  const res: LetterState[] = Array(5).fill("absent");
  const remain: Record<string, number> = {};
  for (let i = 0; i < 5; i++) {
    if (guess[i] === target[i]) {
      res[i] = "correct";
    } else {
      remain[target[i]] = (remain[target[i]] || 0) + 1;
    }
  }
  for (let i = 0; i < 5; i++) {
    if (res[i] === "correct") continue;
    const ch = guess[i];
    if (remain[ch] && remain[ch] > 0) {
      res[i] = "present";
      remain[ch]--;
    }
  }
  return res;
}

function normalizeTrLetter(raw: string): string {
  const map: Record<string, string> = {
    ç: "C", Ç: "C", ğ: "G", Ğ: "G", ı: "I", İ: "I", ö: "O", Ö: "O", ş: "S", Ş: "S", ü: "U", Ü: "U",
  };
  const mapped = map[raw] ?? raw.toUpperCase();
  return /^[A-Z]$/.test(mapped) ? mapped : "";
}

function pickRandomWord(): string {
  const pool = CLEAN_WORDS_5.length > 0 ? CLEAN_WORDS_5 : TR_WORDS_5;
  return pool[Math.floor(Math.random() * pool.length)];
}

export default function WordleTrView({
  player,
  allPlayers,
  onBackToHub,
  onRequestNewGameWithGate,
}: SoloPuzzleCommonProps) {
  const [target, setTarget] = useState<string>(() => pickRandomWord());
  const [guesses, setGuesses] = useState<string[]>([]);
  const [current, setCurrent] = useState<string>("");
  const [score, setScore] = useState(0);
  const [hintMsg, setHintMsg] = useState<string>("5 harfli Türkçe kelimeyi tahmin et! (İ→I, Ş→S, Ç→C, Ğ→G, Ö→O, Ü→U)");
  const [result, setResult] = useState<PuzzleResultOverlay | null>(null);
  const submittedRef = useRef(false);

  const finishGame = useCallback(
    async (won: boolean, tries: number) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      const rawScore = won ? Math.max(1200, 4800 - (tries - 1) * 650) : 250;
      const clean = clampGameScore("wordleTr", rawScore);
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
          game: "wordleTr",
          score: clean,
          won,
          modeLabel: won ? `${tries}/6 Tahminde Bildi` : `Kelime: ${target}`,
        },
        allPlayers
      );
      setResult({
        won,
        title: won ? "Harika! Kelimeyi Buldun!" : "Hakkın Bitti!",
        subtitle: won
          ? `Gizli kelime "${target}" — ${tries}. denemede çözdün!`
          : `Gizli kelime "${target}" idi.`,
        score: clean,
        isNewBest: res.isNewPersonalBest,
      });
    },
    [player, allPlayers, target]
  );

  const submitGuess = useCallback(() => {
    if (result) return;
    if (current.length !== 5) {
      sound.playInvalid();
      setHintMsg("Lütfen tam 5 harf gir!");
      return;
    }
    sound.playClick();
    const nextGuesses = [...guesses, current];
    setGuesses(nextGuesses);
    setCurrent("");

    if (current === target) {
      void finishGame(true, nextGuesses.length);
    } else if (nextGuesses.length >= 6) {
      void finishGame(false, 6);
    } else {
      setHintMsg(`${6 - nextGuesses.length} tahmin hakkın kaldı.`);
    }
  }, [current, guesses, result, target, finishGame]);

  const handleKey = useCallback(
    (key: string) => {
      if (result) return;
      if (key === "ENTER") {
        submitGuess();
      } else if (key === "BACK") {
        setCurrent((prev) => prev.slice(0, -1));
      } else {
        const ch = normalizeTrLetter(key);
        if (ch && current.length < 5) {
          sound.playClick();
          setCurrent((prev) => (prev + ch).slice(0, 5));
        }
      }
    },
    [current.length, result, submitGuess]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleKey("ENTER");
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleKey("BACK");
      } else if (e.key.length === 1) {
        handleKey(e.key);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleKey]);

  // Klavye harf durum haritası
  const keyStatus: Record<string, LetterState> = {};
  const priority: Record<LetterState, number> = {
    empty: 0,
    absent: 1,
    present: 2,
    correct: 3,
  };
  guesses.forEach((g) => {
    const states = evaluateGuess(g, target);
    for (let i = 0; i < 5; i++) {
      const ch = g[i];
      if (!keyStatus[ch] || priority[states[i]] > priority[keyStatus[ch]]) {
        keyStatus[ch] = states[i];
      }
    }
  });

  const handleReset = () => {
    submittedRef.current = false;
    setTarget(pickRandomWord());
    setGuesses([]);
    setCurrent("");
    setScore(0);
    setHintMsg("Yeni 5 harfli kelime hazır!");
    setResult(null);
  };

  return (
    <SoloPuzzleShell
      gameKey="wordleTr"
      player={player}
      score={score}
      statusText={hintMsg}
      stats={[{ label: "Hak", value: `${guesses.length}/6`, accentClass: "text-emerald-300" }]}
      result={result}
      onBackToHub={onBackToHub}
      onRequestNewGameWithGate={onRequestNewGameWithGate}
      onPlayAgain={handleReset}
    >
      {/* 6x5 Harf Izgarası */}
      <div className="grid grid-rows-6 gap-1.5 w-full max-w-[290px] sm:max-w-[320px]">
        {Array.from({ length: 6 }).map((_, rowIdx) => {
          const isPast = rowIdx < guesses.length;
          const isCurrent = rowIdx === guesses.length;
          const word = isPast ? guesses[rowIdx] : isCurrent ? current : "";
          const states = isPast ? evaluateGuess(word, target) : null;

          return (
            <div key={rowIdx} className="grid grid-cols-5 gap-1.5">
              {Array.from({ length: 5 }).map((__, colIdx) => {
                const ch = word[colIdx] || "";
                const st = states ? states[colIdx] : "empty";
                const cellClass =
                  st === "correct"
                    ? "border-emerald-400 bg-emerald-500 text-slate-950"
                    : st === "present"
                    ? "border-amber-400 bg-amber-500 text-slate-950"
                    : st === "absent"
                    ? "border-slate-700 bg-slate-800 text-slate-400"
                    : ch
                    ? "border-cyan-400/70 bg-slate-900 text-white"
                    : "border-white/15 bg-slate-950/80 text-white";

                return (
                  <div
                    key={colIdx}
                    className={`flex aspect-square items-center justify-center rounded-xl border-2 text-lg sm:text-xl font-black transition-colors ${cellClass}`}
                  >
                    {ch}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Dokunmatik Klavye */}
      <div className="mt-3 flex w-full max-w-[440px] flex-col gap-1.5">
        {KEY_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="flex justify-center gap-1">
            {row.map((k) => {
              const st = keyStatus[k];
              const isAction = k === "ENTER" || k === "BACK";
              const bgClass =
                st === "correct"
                  ? "bg-emerald-500 text-slate-950 border-emerald-300"
                  : st === "present"
                  ? "bg-amber-500 text-slate-950 border-amber-300"
                  : st === "absent"
                  ? "bg-slate-800/80 text-slate-500 border-white/5"
                  : isAction
                  ? "bg-indigo-600 text-white border-indigo-400/60 px-2.5 sm:px-3"
                  : "bg-slate-800 text-white border-white/15 hover:bg-slate-700";

              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleKey(k)}
                  className={`flex h-10 sm:h-11 min-w-[28px] sm:min-w-[36px] flex-1 max-w-[46px] items-center justify-center rounded-lg border text-xs sm:text-sm font-black active:scale-95 transition cursor-pointer ${bgClass}`}
                >
                  {k === "ENTER" ? (
                    <CornerDownLeft className="h-4 w-4" />
                  ) : k === "BACK" ? (
                    <Delete className="h-4 w-4" />
                  ) : (
                    k
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </SoloPuzzleShell>
  );
}
