"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  PiArrowLeftBold,
  PiArrowCounterClockwiseBold,
  PiTrophyFill,
  PiSparkleFill,
  PiMedalFill,
  PiLockSimpleBold,
  PiHandTapBold,
  PiRobotBold,
} from "react-icons/pi";
import {
  SMARTBOARD_SLOTS,
  type MultiplayerFinalStanding,
  type MultiplayerGameKey,
  type MultiplayerSeat,
} from "@/lib/firestore";
import { HowToPlayButton } from "@/components/HowToPlayButton";
import {
  isBerkay1077Player,
  triggerBerkayWinCelebration,
} from "@/lib/berkayCelebration";
import { getBotDifficultyConfig } from "@/lib/aiDifficulty";
import { useChristmasTheme } from "@/lib/christmasTheme";
import { SnowCap, SantaHat } from "@/components/christmas/WinterDeco";
import RollingScore from "./RollingScore";
import PlayerAvatar from "./PlayerAvatar";

export interface StudioPlayerHudState {
  seat: MultiplayerSeat;
  actionScore: number;
  statLabel: string;
  /** 0..1 — tahtadaki payı (alt çubukta gösterilir) */
  share?: number;
  eliminated?: boolean;
}

interface StudioGameFrameProps {
  gameKey?: MultiplayerGameKey;
  gameTitle: string;
  GameIcon: React.ComponentType<{ className?: string }>;
  modeSubtitle: string;
  playersHud: StudioPlayerHudState[];
  activeSlotIndex: number;
  isAnimating: boolean;
  hintText?: string;
  finalStandings: MultiplayerFinalStanding[] | null;
  onBackToHub: () => void;
  onRestartWithGate: () => void;
  bottomBarContent?: React.ReactNode;
  children: React.ReactNode;
}

const MEDAL_COLORS = ["#f5c542", "#c9d1dc", "#d08a4e"];

/**
 * Modern, sade akıllı tahta oyun çerçevesi (react-icons, yılbaşı teması uyumlu).
 * SmartboardFrame ile aynı görevleri görür; şimdilik Chain Reaction kullanıyor.
 */
export default function StudioGameFrame({
  gameKey,
  gameTitle,
  GameIcon,
  modeSubtitle,
  playersHud,
  activeSlotIndex,
  isAnimating,
  hintText,
  finalStandings,
  onBackToHub,
  onRestartWithGate,
  bottomBarContent,
  children,
}: StudioGameFrameProps) {
  const { christmasEnabled } = useChristmasTheme();
  const turnTheme = SMARTBOARD_SLOTS[activeSlotIndex % SMARTBOARD_SLOTS.length];
  const activeEntry =
    playersHud.find((p) => p.seat.slotIndex === activeSlotIndex) ?? playersHud[0];

  React.useEffect(() => {
    if (!finalStandings) return;
    if (finalStandings.some((st) => st.rank === 1 && !st.isBot && isBerkay1077Player(st.player))) {
      triggerBerkayWinCelebration(gameKey);
    }
  }, [finalStandings, gameKey]);

  return (
    <div
      className="sg-frame"
      data-xmas={christmasEnabled}
      style={{ "--turn": turnTheme.hex, "--turn-l": turnTheme.lightHex } as React.CSSProperties}
    >
      {/* ÜST ÇUBUK */}
      <header className="sg-bar sg-top">
        <SnowCap seed={`frame-top-${gameKey ?? "x"}`} />
        <div className="flex min-w-0 items-center gap-3">
          <span className="sg-icon">
            <GameIcon className="h-5 w-5" />
            <SantaHat className="!left-[-9px] !top-[-12px] !w-[24px]" />
          </span>
          <div className="min-w-0">
            <div className="sg-title truncate">{gameTitle}</div>
            <div className="sg-sub truncate">{modeSubtitle}</div>
          </div>
          {gameKey && <HowToPlayButton gameKey={gameKey} variant="icon" className="sg-help" />}
        </div>

        {/* Sıra göstergesi */}
        {activeEntry && (
          <AnimatePresence mode="wait">
            <motion.div
              key={`turn-${activeSlotIndex}`}
              className="sg-turn"
              initial={{ y: -8, opacity: 0, scale: 0.96 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 8, opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            >
              <span className="sg-turn-ring">
                <PlayerAvatar
                  avatarUrl={activeEntry.seat.player.avatarUrl}
                  avatar={activeEntry.seat.player.avatar}
                  name={activeEntry.seat.player.name}
                  className="h-9 w-9 rounded-full bg-[#0b0d12] text-xl"
                />
              </span>
              <div className="min-w-0">
                <div className="sg-turn-eyebrow">
                  {isAnimating ? (
                    <>
                      <PiLockSimpleBold className="h-3 w-3" /> Zincir sürüyor
                    </>
                  ) : activeEntry.seat.isBot ? (
                    <>
                      <PiRobotBold className="h-3 w-3" /> Bot düşünüyor
                    </>
                  ) : (
                    <>
                      <PiHandTapBold className="h-3 w-3" /> Sıra sende
                    </>
                  )}
                </div>
                <div className="sg-turn-name truncate">{activeEntry.seat.player.name}</div>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* Oyuncular */}
        <div className="sg-players no-scrollbar">
          {playersHud.map((item) => {
            const t = SMARTBOARD_SLOTS[item.seat.slotIndex % SMARTBOARD_SLOTS.length];
            const isTurn = item.seat.slotIndex === activeSlotIndex;
            return (
              <div
                key={item.seat.slotIndex}
                className="sg-player"
                data-turn={isTurn}
                data-out={Boolean(item.eliminated)}
                style={{ "--c": t.hex } as React.CSSProperties}
              >
                <PlayerAvatar
                  avatarUrl={item.seat.player.avatarUrl}
                  avatar={item.seat.player.avatar}
                  name={item.seat.player.name}
                  className="h-7 w-7 rounded-full bg-[#0b0d12] text-base"
                />
                <div className="min-w-0">
                  <div className="sg-player-name truncate">{item.seat.player.name}</div>
                  <div className="sg-player-meta">
                    <RollingScore value={item.actionScore} className="sg-player-score" />
                    <span>· {item.statLabel}</span>
                  </div>
                </div>
                {item.share !== undefined && (
                  <span className="sg-share" aria-hidden>
                    <motion.i
                      initial={false}
                      animate={{ scaleX: Math.max(0, Math.min(1, item.share)) }}
                      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </header>

      {hintText && (
        <AnimatePresence mode="wait">
          <motion.p
            key={hintText}
            className="sg-hint"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {hintText}
          </motion.p>
        </AnimatePresence>
      )}

      {/* SAHNE */}
      <div className="sg-stage">{children}</div>

      {/* ALT ÇUBUK */}
      <footer className="sg-bar sg-bottom">
        <button type="button" onClick={onBackToHub} className="sg-btn">
          <PiArrowLeftBold className="h-4 w-4" />
          <span className="hidden sm:inline">Ana menü</span>
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-center">{bottomBarContent}</div>
        <button type="button" onClick={onRestartWithGate} className="sg-btn sg-btn-accent">
          <PiArrowCounterClockwiseBold className="h-4 w-4" />
          <span className="hidden sm:inline">Yeni maç</span>
        </button>
      </footer>

      {/* MAÇ SONUCU */}
      <AnimatePresence>
        {finalStandings && finalStandings.length > 0 && (
          <motion.div
            className="sg-result-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="sg-result"
              initial={{ y: 24, scale: 0.96, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              <SnowCap seed={`result-${gameKey ?? "x"}`} />
              {(() => {
                const champ = finalStandings.find((s) => s.rank === 1) ?? finalStandings[0];
                const ct = SMARTBOARD_SLOTS[champ.slotIndex % SMARTBOARD_SLOTS.length];
                const diff = finalStandings[0]?.matchBotDifficulty
                  ? getBotDifficultyConfig(finalStandings[0].matchBotDifficulty)
                  : null;
                return (
                  <div className="flex flex-col items-center text-center">
                    <p className="sg-eyebrow">
                      {gameTitle} · Maç sonucu{diff ? ` · ${diff.shortLabel} ${diff.multiplierLabel}` : ""}
                    </p>
                    <motion.div
                      className="sg-champ"
                      style={{ "--c": ct.hex } as React.CSSProperties}
                      initial={{ scale: 0.6, rotate: -8 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.15 }}
                    >
                      <PlayerAvatar
                        avatarUrl={champ.player.avatarUrl}
                        avatar={champ.player.avatar}
                        name={champ.player.name}
                        className="h-20 w-20 rounded-full bg-[#0b0d12] text-4xl"
                      />
                      <span className="sg-champ-badge">
                        <PiTrophyFill className="h-4 w-4" />
                      </span>
                    </motion.div>
                    <h2 className="sg-champ-name">{champ.player.name}</h2>
                    <p className="sg-sub">
                      {ct.colorName} · +{champ.finalScore.toLocaleString("tr-TR")} puan
                    </p>
                  </div>
                );
              })()}

              <ol className="mt-5 space-y-2">
                {finalStandings
                  .slice()
                  .sort((a, b) => a.rank - b.rank)
                  .map((st, i) => {
                    const t = SMARTBOARD_SLOTS[st.slotIndex % SMARTBOARD_SLOTS.length];
                    return (
                      <motion.li
                        key={st.slotIndex}
                        className="sg-row"
                        data-first={st.rank === 1}
                        style={{ "--c": t.hex } as React.CSSProperties}
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.3 + i * 0.07, duration: 0.35 }}
                      >
                        <span className="sg-rank">
                          {st.rank <= 3 ? (
                            <PiMedalFill className="h-5 w-5" style={{ color: MEDAL_COLORS[st.rank - 1] }} />
                          ) : (
                            st.rank
                          )}
                        </span>
                        <PlayerAvatar
                          avatarUrl={st.player.avatarUrl}
                          avatar={st.player.avatar}
                          name={st.player.name}
                          className="h-9 w-9 rounded-full bg-[#0b0d12] text-xl"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <i className="sg-dot" />
                            <span className="truncate text-sm font-semibold text-white">{st.player.name}</span>
                            {st.isNewPersonalBest && (
                              <span className="sg-record">
                                <PiSparkleFill className="h-3 w-3" /> Yeni rekor
                              </span>
                            )}
                          </div>
                          <div className="truncate text-[11px] text-[#8b90a0]">
                            {st.statSummary || `Aksiyon ${st.actionScore.toLocaleString("tr-TR")} P`}
                            {st.isBot ? " · Bot" : ""}
                          </div>
                        </div>
                        <div className="sg-points">+{st.finalScore.toLocaleString("tr-TR")}</div>
                      </motion.li>
                    );
                  })}
              </ol>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <button type="button" onClick={onBackToHub} className="sg-btn justify-center">
                  <PiArrowLeftBold className="h-4 w-4" /> Ana menü
                </button>
                <button type="button" onClick={onRestartWithGate} className="sg-btn sg-btn-primary justify-center">
                  <PiArrowCounterClockwiseBold className="h-4 w-4" /> Yeni maç
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
