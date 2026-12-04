"use client";

import React, { useEffect, useRef, useState } from "react";
import { Lock, Unlock } from "lucide-react";
import { motion } from "framer-motion";
import type { MultiplayerFinalStanding, MultiplayerSeat } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { TabletopGameShell } from "../shared/TabletopGameShell";
import { TABLETOP_PALETTES, finalizeTabletopMatch } from "../shared/tabletopHelpers";
import {
  YAHTZEE_CATEGORIES,
  advanceYahtzeeTurn,
  applyYahtzeeScore,
  chooseYahtzeeBotDecision,
  createInitialYahtzeeState,
  getYahtzeeTotals,
  rollYahtzeeDice,
  scoreYahtzeeCategory,
  type YahtzeeCategory,
  type YahtzeeState,
} from "./engine";

interface YahtzeeViewProps {
  seats: MultiplayerSeat[];
  onBackToHub: () => void;
  onRequestNewGameWithGate: () => void;
}

function DieFace({
  value,
  held,
  disabled,
  onClick,
}: {
  value: number;
  held: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const pipsMap: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const pips = pipsMap[value] ?? [];

  return (
    <motion.button
      whileTap={disabled ? undefined : { scale: 0.92 }}
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`relative grid h-20 w-20 grid-cols-3 grid-rows-3 place-items-center rounded-2xl border-4 p-2.5 transition ${
        held
          ? "border-amber-600 bg-amber-100 ring-4 ring-amber-400 shadow-[0_5px_0_#92400e]"
          : "border-slate-900 bg-white shadow-[0_5px_0_#0f172a]"
      } ${disabled ? "opacity-75" : "cursor-pointer hover:-translate-y-0.5"}`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`h-3.5 w-3.5 rounded-full ${
            pips.includes(idx)
              ? value === 1
                ? "bg-rose-600"
                : "bg-slate-900"
              : "bg-transparent"
          }`}
        />
      ))}
      <span
        className={`absolute -top-2.5 -right-2.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-slate-900 text-[10px] ${
          held ? "bg-amber-400 text-slate-950" : "bg-white text-slate-500"
        }`}
      >
        {held ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3 w-3" />}
      </span>
    </motion.button>
  );
}

export function YahtzeeView({
  seats,
  onBackToHub,
  onRequestNewGameWithGate,
}: YahtzeeViewProps) {
  const [game, setGame] = useState<YahtzeeState>(() =>
    createInitialYahtzeeState(seats.length)
  );
  const [banner, setBanner] = useState<string | null>(null);
  const [finalStandings, setFinalStandings] =
    useState<MultiplayerFinalStanding[] | null>(null);

  const unmountedRef = useRef(false);
  const recordedRef = useRef(false);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  const currentSeat = seats[game.turnIndex];

  useEffect(() => {
    if (game.phase !== "game_over" || recordedRef.current) return;
    recordedRef.current = true;
    sound.playVictory();
    const rawScores = game.cards.map((c) => getYahtzeeTotals(c).total);
    const summaries = game.cards.map((c) => {
      const t = getYahtzeeTotals(c);
      return `${t.total} Puan (${t.upperBonus > 0 ? "+35 Bonus!" : "Bonus Yok"})`;
    });
    void finalizeTabletopMatch({
      game: "yahtzee",
      seats,
      rawScores,
      statSummaries: summaries,
      modeLabel: `${seats.length} Kişilik 5 Zar Avı`,
    }).then((res) => {
      if (!unmountedRef.current) setFinalStandings(res);
    });
  }, [game.phase, game.cards, seats]);

  useEffect(() => {
    if (game.phase !== "roll" || !currentSeat?.isBot) return;
    const t = setTimeout(() => {
      if (unmountedRef.current) return;
      const dec = chooseYahtzeeBotDecision(game);
      if (dec.action === "roll") {
        sound.playMonopolyDiceRoll();
        setGame((prev) => {
          const withHold = dec.holdMask
            ? { ...prev, held: dec.holdMask }
            : prev;
          return rollYahtzeeDice(withHold);
        });
      } else if (dec.category) {
        sound.playTabletopScorePop();
        const next = applyYahtzeeScore(game, dec.category);
        setGame(next);
        setBanner(`🤖 ${currentSeat.player.name}: ${next.lastScoredText}`);
      }
    }, 750);
    return () => clearTimeout(t);
  }, [game, currentSeat]);

  const handleRoll = () => {
    if (game.phase !== "roll" || game.rollsLeft <= 0 || currentSeat?.isBot)
      return;
    sound.playMonopolyDiceRoll();
    setGame((prev) => rollYahtzeeDice(prev));
  };

  const handleToggleHold = (idx: number) => {
    if (
      game.phase !== "roll" ||
      game.rollsLeft === 3 ||
      game.rollsLeft === 0 ||
      currentSeat?.isBot
    )
      return;
    sound.playClick();
    setGame((prev) => ({
      ...prev,
      held: prev.held.map((h, i) => (i === idx ? !h : h)),
    }));
  };

  const handlePickCategory = (cat: YahtzeeCategory) => {
    if (game.phase !== "roll" || game.rollsLeft === 3 || currentSeat?.isBot)
      return;
    if (game.cards[game.turnIndex][cat] !== undefined) return;
    sound.playTabletopScorePop();
    const next = applyYahtzeeScore(game, cat);
    setGame(next);
    setBanner(`${currentSeat.player.name}: ${next.lastScoredText}`);
  };

  const hudPlayers = seats.map((seat, idx) => {
    const t = getYahtzeeTotals(game.cards[idx]);
    return {
      seat,
      scoreLabel: `${t.total} P`,
      secondaryLabel: `Üst: ${t.upperSum}/63 ${t.upperBonus > 0 ? "✅+35" : ""}`,
    };
  });

  const hasRolledThisTurn = game.rollsLeft < 3;

  return (
    <TabletopGameShell
      gameKey="yahtzee"
      title="Yahtzee"
      icon="🎲"
      subtitle={`Tur ${game.round}/13`}
      players={hudPlayers}
      activeIndex={game.turnIndex}
      turnNumber={game.round}
      statusText={
        game.phase === "turn_done"
          ? "Skor yazıldı — sırayı geçebilirsiniz."
          : !hasRolledThisTurn
          ? "İlk atış için 'Zar At!' butonuna basın."
          : `Kalan atış: ${game.rollsLeft}. Zarları kilitleyip at ya da tablodan bir kategoriye yaz!`
      }
      actionBanner={banner}
      pendingContinue={
        game.phase === "turn_done"
          ? {
              label: "➡️ Sırayı Geç",
              detail: game.lastScoredText ?? undefined,
              onContinue: () => {
                setBanner(null);
                setGame((prev) => advanceYahtzeeTurn(prev));
              },
            }
          : null
      }
      onBackToHub={onBackToHub}
      onRestartWithGate={onRequestNewGameWithGate}
      finalStandings={finalStandings}
      centerContent={
        <div className="flex h-full w-full flex-col gap-3 p-1">
          {/* ÜST: 5 ZAR ALANI */}
          <div className="flex flex-wrap items-center justify-center gap-4 rounded-2xl border-3 border-slate-900 bg-[#0F5132] p-4 shadow-[0_5px_0_#0f172a]">
            {game.dice.map((val, idx) => (
              <DieFace
                key={idx}
                value={val}
                held={game.held[idx]}
                disabled={
                  game.phase !== "roll" ||
                  game.rollsLeft === 3 ||
                  game.rollsLeft === 0 ||
                  !!currentSeat?.isBot
                }
                onClick={() => handleToggleHold(idx)}
              />
            ))}
          </div>

          {/* ALT: RENKLİ SKOR TABLOSU */}
          <div className="min-h-0 flex-1 overflow-auto rounded-2xl border-3 border-slate-900 bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-900 text-white">
                <tr>
                  <th className="px-3 py-2 font-black">Kategori</th>
                  <th className="hidden px-2 py-2 font-bold text-slate-300 sm:table-cell">
                    Kural
                  </th>
                  {seats.map((s, idx) => (
                    <th
                      key={s.player.id + idx}
                      className={`px-2.5 py-2 text-center font-black ${
                        idx === game.turnIndex ? "bg-amber-400 text-slate-950" : ""
                      }`}
                    >
                      {s.player.avatar} {s.player.name.split(" ")[0]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {YAHTZEE_CATEGORIES.map((cat) => (
                  <tr
                    key={cat.key}
                    className={`border-b border-slate-200 ${
                      cat.section === "upper" ? "bg-[#FBF6E9]/60" : "bg-white"
                    }`}
                  >
                    <td className="px-3 py-1.5 font-extrabold text-slate-900">
                      {cat.label}
                    </td>
                    <td className="hidden px-2 py-1.5 font-semibold text-slate-500 sm:table-cell">
                      {cat.hint}
                    </td>
                    {seats.map((_, idx) => {
                      const val = game.cards[idx][cat.key];
                      const isActiveCol =
                        idx === game.turnIndex &&
                        game.phase === "roll" &&
                        hasRolledThisTurn &&
                        !currentSeat?.isBot &&
                        val === undefined;
                      const preview = isActiveCol
                        ? scoreYahtzeeCategory(game.dice, cat.key)
                        : null;

                      return (
                        <td key={idx} className="px-2 py-1 text-center">
                          {val !== undefined ? (
                            <span
                              className={`inline-block min-w-[2.2rem] rounded-lg px-2 py-0.5 font-black ${
                                TABLETOP_PALETTES[idx % 4].softBg
                              } text-slate-900`}
                            >
                              {val}
                            </span>
                          ) : isActiveCol ? (
                            <button
                              type="button"
                              onClick={() => handlePickCategory(cat.key)}
                              className={`min-w-[2.6rem] cursor-pointer rounded-lg border-2 border-slate-900 px-2 py-0.5 font-black shadow-[0_2px_0_#0f172a] transition hover:scale-105 ${
                                (preview ?? 0) > 0
                                  ? "bg-emerald-300 text-slate-950"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              +{preview}
                            </button>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr className="bg-amber-100 font-black">
                  <td className="px-3 py-2 text-slate-950" colSpan={2}>
                    TOPLAM (+35 Bonus Dahil)
                  </td>
                  {seats.map((_, idx) => (
                    <td key={idx} className="px-2 py-2 text-center text-sm text-slate-950">
                      {getYahtzeeTotals(game.cards[idx]).total}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      }
      rightPanelContent={
        <div className="space-y-3">
          {game.phase === "roll" && !currentSeat?.isBot && game.rollsLeft > 0 && (
            <button
              type="button"
              onClick={handleRoll}
              className="font-monopoly-title w-full cursor-pointer rounded-2xl border-3 border-slate-900 bg-amber-300 py-4 text-xl font-black text-slate-950 shadow-[0_5px_0_#0f172a] transition hover:bg-amber-200 active:translate-y-1 active:shadow-none"
            >
              🎲 {game.rollsLeft === 3 ? "Zar At!" : `Tekrar At (${game.rollsLeft})`}
            </button>
          )}

          <div className="rounded-2xl border-2 border-slate-900/20 bg-[#FBF6E9] p-3 text-xs font-bold leading-relaxed text-slate-700">
            • Beğendiğin zarlara dokunarak 🔒 kilitle.
            <br />• Atış yaptıktan sonra tablodaki kendi sütunundaki yeşil
            butonlara basarak puanını yazdır.
            <br />• Üst bölüm (1&apos;ler–6&apos;lar) toplamı <b>63+</b> olursa{" "}
            <b>+35 BONUS</b> kazanırsın!
          </div>
        </div>
      }
    />
  );
}
