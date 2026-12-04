"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Lock, Unlock } from "lucide-react";
import type { MultiplayerFinalStanding, MultiplayerSeat } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { TabletopGameShell } from "../shared/TabletopGameShell";
import { TABLETOP_PALETTES, finalizeTabletopMatch } from "../shared/tabletopHelpers";
import {
  ARENA_DIE_META,
  ARENA_HEROES,
  advanceDiceArenaTurn,
  createInitialDiceArenaState,
  resolveArenaAction,
  rollArenaDice,
  runDiceArenaBotStep,
  setFighterHero,
  type DiceArenaState,
} from "./heroes";

interface DiceArenaViewProps {
  seats: MultiplayerSeat[];
  onBackToHub: () => void;
  onRequestNewGameWithGate: () => void;
}

export function DiceArenaView({
  seats,
  onBackToHub,
  onRequestNewGameWithGate,
}: DiceArenaViewProps) {
  const [game, setGame] = useState<DiceArenaState>(() =>
    createInitialDiceArenaState(seats.length)
  );
  const [targetIdx, setTargetIdx] = useState<number>(1);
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

  // Hedef otomatik geçerli ilk canlı rakibe ayarla
  useEffect(() => {
    if (
      targetIdx === game.turnIndex ||
      !game.fighters[targetIdx]?.alive
    ) {
      const firstOpp = game.fighters.findIndex(
        (f, idx) => idx !== game.turnIndex && f.alive
      );
      if (firstOpp >= 0) setTargetIdx(firstOpp);
    }
  }, [game.turnIndex, game.fighters, targetIdx]);

  useEffect(() => {
    if (game.phase !== "game_over" || recordedRef.current) return;
    recordedRef.current = true;
    sound.playVictory();
    const rawScores = game.fighters.map(
      (f) => (f.alive ? 500 : f.eliminatedAtRound * 35) + f.damageDealt * 10
    );
    const summaries = game.fighters.map((f) => {
      const hero = ARENA_HEROES.find((h) => h.id === f.heroId)!;
      return f.alive
        ? `🏆 ${hero.icon} Hayatta (${f.damageDealt} Hasar)`
        : `${hero.icon} ${f.eliminatedAtRound}. turda düştü`;
    });
    void finalizeTabletopMatch({
      game: "diceArena",
      seats,
      rawScores,
      statSummaries: summaries,
      modeLabel: `${seats.length} Kişilik Kahraman Düellosu`,
    }).then((res) => {
      if (!unmountedRef.current) setFinalStandings(res);
    });
  }, [game.phase, game.fighters, seats]);

  useEffect(() => {
    if (game.phase !== "roll" || !currentSeat?.isBot) return;
    const t = setTimeout(() => {
      if (unmountedRef.current) return;
      const step = runDiceArenaBotStep(game);
      if (step.action === "roll") {
        sound.playMonopolyDiceRoll();
        setGame((prev) => {
          const withHold = step.holdMask
            ? { ...prev, held: step.holdMask }
            : prev;
          return rollArenaDice(withHold);
        });
      } else if (step.targetIndex !== undefined) {
        sound.playTabletopSwordHit();
        const next = resolveArenaAction(game, step.targetIndex);
        setGame(next);
        setBanner(
          `🤖 ${currentSeat.player.name} → ${seats[step.targetIndex].player.name}: ${next.lastActionSummary}`
        );
      }
    }, 750);
    return () => clearTimeout(t);
  }, [game, currentSeat, seats]);

  const handleRoll = () => {
    if (game.phase !== "roll" || game.rollsLeft <= 0 || currentSeat?.isBot)
      return;
    sound.playMonopolyDiceRoll();
    setGame((prev) => rollArenaDice(prev));
  };

  const handleApplyCombat = () => {
    if (
      game.phase !== "roll" ||
      game.rollsLeft === 3 ||
      currentSeat?.isBot
    )
      return;
    sound.playTabletopSwordHit();
    const next = resolveArenaAction(game, targetIdx);
    setGame(next);
    setBanner(
      `${currentSeat.player.name} → ${seats[targetIdx].player.name}: ${next.lastActionSummary}`
    );
  };

  const hudPlayers = seats.map((seat, idx) => {
    const f = game.fighters[idx];
    const hero = ARENA_HEROES.find((h) => h.id === f.heroId)!;
    return {
      seat,
      scoreLabel: f.alive ? `❤️ ${f.hp}/${f.maxHp}` : "💀 Düştü",
      secondaryLabel: `${hero.icon} ${hero.name}`,
      badgeText: `🛡️ ${f.shield}`,
      eliminated: !f.alive,
    };
  });

  return (
    <TabletopGameShell
      gameKey="diceArena"
      title="Zar Arenası"
      icon="⚔️"
      subtitle={
        game.phase === "hero_select"
          ? "Kahraman Seçimi"
          : `Tur ${game.round}`
      }
      players={hudPlayers}
      activeIndex={game.turnIndex}
      turnNumber={game.round}
      statusText={
        game.phase === "hero_select"
          ? "Her oyuncu dilerse kahramanını değiştirip 'Arenayı Başlat!' diyebilir."
          : game.phase === "turn_done"
          ? "Saldırı/şifa uygulandı — sırayı geçebilirsiniz."
          : game.rollsLeft === 3
          ? "Savaş zarlarını salla!"
          : "Zarları kilitleyip tekrar at ya da hedef seçip Hamleyi Uygula!"
      }
      actionBanner={banner}
      pendingContinue={
        game.phase === "turn_done"
          ? {
              label: "➡️ Sırayı Geç",
              detail: game.lastActionSummary ?? undefined,
              onContinue: () => {
                setBanner(null);
                setGame((prev) => advanceDiceArenaTurn(prev));
              },
            }
          : null
      }
      onBackToHub={onBackToHub}
      onRestartWithGate={onRequestNewGameWithGate}
      finalStandings={finalStandings}
      centerContent={
        game.phase === "hero_select" ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-3">
            <div className="grid w-full max-w-4xl grid-cols-1 gap-3 md:grid-cols-2">
              {seats.map((seat, pIdx) => {
                const fighter = game.fighters[pIdx];
                const hero = ARENA_HEROES.find((h) => h.id === fighter.heroId)!;
                return (
                  <div
                    key={seat.player.id + pIdx}
                    className="rounded-2xl border-3 border-slate-900 bg-[#FBF6E9] p-3 shadow-[0_4px_0_#0f172a]"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-monopoly-title text-base font-black">
                        {seat.player.avatar} {seat.player.name}
                      </span>
                      <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-xs font-black text-white">
                        {hero.icon} {hero.name} ({hero.maxHp} HP)
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {ARENA_HEROES.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => {
                            sound.playClick();
                            setGame((prev) => setFighterHero(prev, pIdx, h.id));
                          }}
                          className={`cursor-pointer rounded-xl border-2 p-2 text-center transition ${
                            fighter.heroId === h.id
                              ? "border-slate-900 bg-amber-300 ring-2 ring-amber-500"
                              : "border-slate-900/25 bg-white hover:bg-slate-50"
                          }`}
                        >
                          <div className="text-2xl">{h.icon}</div>
                          <div className="mt-0.5 text-[10px] font-black leading-tight">
                            {h.name.split(" ")[0]}
                          </div>
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-xs font-bold text-slate-600">
                      <b>Pasif:</b> {hero.passiveDesc} • <b>Kombo:</b>{" "}
                      {hero.comboDesc}
                    </p>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                sound.playDuelClash();
                setGame((prev) => ({ ...prev, phase: "roll" }));
              }}
              className="font-monopoly-title cursor-pointer rounded-2xl border-4 border-slate-900 bg-emerald-400 px-10 py-4 text-xl font-black text-slate-950 shadow-[0_6px_0_#0f172a] transition hover:bg-emerald-300 active:translate-y-1 active:shadow-none"
            >
              ⚔️ Arenayı Başlat!
            </button>
          </div>
        ) : (
          <div className="flex h-full w-full flex-col justify-between gap-3 p-2">
            {/* KAHRAMAN KARTLARI (HEDEF SEÇİMİ) */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {seats.map((seat, idx) => {
                const f = game.fighters[idx];
                const hero = ARENA_HEROES.find((h) => h.id === f.heroId)!;
                const isSelf = idx === game.turnIndex;
                const isTarget = idx === targetIdx && !isSelf && f.alive;
                const hpPct = Math.round((f.hp / f.maxHp) * 100);

                return (
                  <button
                    key={seat.player.id + idx}
                    type="button"
                    disabled={isSelf || !f.alive || game.phase !== "roll"}
                    onClick={() => {
                      sound.playClick();
                      setTargetIdx(idx);
                    }}
                    className={`relative flex flex-col justify-between rounded-2xl border-3 p-3 text-left transition ${
                      !f.alive
                        ? "border-slate-400 bg-slate-200 opacity-50 grayscale"
                        : isSelf
                        ? `border-slate-900 ${TABLETOP_PALETTES[idx % 4].softBg} ring-4 ${TABLETOP_PALETTES[idx % 4].ring}`
                        : isTarget
                        ? "cursor-pointer border-rose-700 bg-rose-100 ring-4 ring-rose-500 shadow-[0_5px_0_#9f1239]"
                        : "cursor-pointer border-slate-900 bg-white hover:bg-amber-50 shadow-[0_4px_0_#0f172a]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-monopoly-title text-sm font-black">
                        {seat.player.avatar} {seat.player.name.split(" ")[0]}
                      </span>
                      {isTarget && (
                        <span className="rounded-md bg-rose-600 px-1.5 py-0.5 text-[10px] font-black text-white">
                          🎯 HEDEF
                        </span>
                      )}
                      {isSelf && (
                        <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-black text-white">
                          SEN
                        </span>
                      )}
                    </div>

                    <div className="my-2 flex items-center gap-2.5">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-slate-900 bg-gradient-to-br ${hero.gradient} text-2xl shadow`}
                      >
                        {hero.icon}
                      </div>
                      <div>
                        <div className="text-xs font-black text-slate-900">
                          {hero.name}
                        </div>
                        <div className="text-xs font-bold text-slate-600">
                          ❤️ {f.hp}/{f.maxHp} • 🛡️ {f.shield}
                        </div>
                      </div>
                    </div>

                    <div className="h-3 w-full overflow-hidden rounded-full border border-slate-900 bg-slate-200">
                      <div
                        style={{ width: `${hpPct}%` }}
                        className="h-full bg-gradient-to-r from-rose-500 to-emerald-500 transition-all duration-300"
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* SAVAŞ ZARLARI ARENASI */}
            <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl border-3 border-slate-900 bg-[#1E1B4B] p-4 text-white shadow-[0_6px_0_#0f172a]">
              <div className="text-xs font-black uppercase tracking-wider text-indigo-200">
                5 Savaş Zarı (Kilitlemek için zarlara dokun)
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3.5">
                {game.dice.map((face, idx) => {
                  const meta = ARENA_DIE_META[face];
                  const locked = game.held[idx];
                  const canToggle =
                    game.phase === "roll" &&
                    game.rollsLeft < 3 &&
                    game.rollsLeft > 0 &&
                    !currentSeat?.isBot;

                  return (
                    <motion.button
                      key={idx}
                      whileTap={canToggle ? { scale: 0.9 } : undefined}
                      type="button"
                      disabled={!canToggle}
                      onClick={() => {
                        sound.playClick();
                        setGame((prev) => ({
                          ...prev,
                          held: prev.held.map((h, i) => (i === idx ? !h : h)),
                        }));
                      }}
                      className={`relative flex h-24 w-20 flex-col items-center justify-center rounded-2xl border-3 text-slate-950 transition ${
                        meta.bg
                      } ${
                        locked
                          ? "border-amber-400 ring-4 ring-amber-400 shadow-[0_5px_0_#b45309]"
                          : "border-slate-950 shadow-[0_5px_0_#020617]"
                      } ${canToggle ? "cursor-pointer hover:-translate-y-1" : ""}`}
                    >
                      <span className="text-3xl">{meta.icon}</span>
                      <span className="mt-1 text-xs font-black">{meta.label}</span>
                      <span className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-slate-900 bg-white">
                        {locked ? (
                          <Lock className="h-3.5 w-3.5 text-amber-700" />
                        ) : (
                          <Unlock className="h-3 w-3 text-slate-400" />
                        )}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>
        )
      }
      rightPanelContent={
        <div className="space-y-3">
          {game.phase === "roll" && !currentSeat?.isBot && (
            <>
              {game.rollsLeft > 0 && (
                <button
                  type="button"
                  onClick={handleRoll}
                  className="font-monopoly-title w-full cursor-pointer rounded-2xl border-3 border-slate-900 bg-amber-300 py-3.5 text-lg font-black text-slate-950 shadow-[0_4px_0_#0f172a] hover:bg-amber-200 active:translate-y-1 active:shadow-none"
                >
                  🎲{" "}
                  {game.rollsLeft === 3
                    ? "Savaş Zarlarını At!"
                    : `Tekrar At (${game.rollsLeft} Kaldı)`}
                </button>
              )}

              {game.rollsLeft < 3 && (
                <button
                  type="button"
                  onClick={handleApplyCombat}
                  className="font-monopoly-title w-full cursor-pointer rounded-2xl border-3 border-slate-900 bg-rose-400 py-3.5 text-base font-black text-slate-950 shadow-[0_4px_0_#0f172a] hover:bg-rose-300 active:translate-y-1 active:shadow-none"
                >
                  💥 {seats[targetIdx]?.player.name.split(" ")[0]}&apos;a Uygula!
                </button>
              )}
            </>
          )}

          <div className="rounded-2xl border-2 border-slate-900/15 bg-white p-3">
            <div className="mb-1.5 text-xs font-black uppercase text-slate-700">
              Zar Sembolleri
            </div>
            <div className="space-y-1 text-xs font-bold text-slate-600">
              {Object.entries(ARENA_DIE_META).map(([k, m]) => (
                <div key={k}>
                  {m.icon} <b>{m.label}:</b> {m.desc}
                </div>
              ))}
            </div>
          </div>
        </div>
      }
    />
  );
}
