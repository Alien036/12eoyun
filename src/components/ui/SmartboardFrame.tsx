"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  RotateCcw,
  Trophy,
  Sparkles,
  Lock,
  Hand,
} from "lucide-react";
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
import RollingScore from "./RollingScore";
import PlayerAvatar from "./PlayerAvatar";
import { getBotDifficultyConfig } from "@/lib/aiDifficulty";
import { useChristmasTheme } from "@/lib/christmasTheme";

export interface SmartboardPlayerHudState {
  seat: MultiplayerSeat;
  actionScore: number;
  statLabel: string;
  eliminated?: boolean;
  extraBadge?: string;
}

interface SmartboardFrameProps {
  gameKey?: MultiplayerGameKey;
  gameTitle: string;
  gameIcon: string;
  modeSubtitle: string;
  playersHud: SmartboardPlayerHudState[];
  activeSlotIndex: number;
  isAnimating: boolean;
  statusBannerText?: string;
  finalStandings: MultiplayerFinalStanding[] | null;
  onBackToHub: () => void;
  onRestartWithGate: () => void;
  bottomBarContent?: React.ReactNode;
  children: React.ReactNode;
}

export default function SmartboardFrame({
  gameKey,
  gameTitle,
  gameIcon,
  modeSubtitle,
  playersHud,
  activeSlotIndex,
  isAnimating,
  statusBannerText,
  finalStandings,
  onBackToHub,
  onRestartWithGate,
  bottomBarContent,
  children,
}: SmartboardFrameProps) {
  const { christmasEnabled } = useChristmasTheme();
  const activeSlotTheme =
    SMARTBOARD_SLOTS[activeSlotIndex % SMARTBOARD_SLOTS.length];
  const activeEntry =
    playersHud.find((p) => p.seat.slotIndex === activeSlotIndex) ??
    playersHud[0];

  React.useEffect(() => {
    if (!finalStandings) return;
    if (
      finalStandings.some(
        (st) => st.rank === 1 && !st.isBot && isBerkay1077Player(st.player)
      )
    ) {
      triggerBerkayWinCelebration(gameKey);
    }
  }, [finalStandings, gameKey]);

  return (
    <div
      className={`relative flex h-full w-full max-w-[1560px] flex-col justify-between overflow-hidden rounded-2xl sm:rounded-3xl border-2 p-1.5 sm:p-3 transition-shadow duration-300 select-none touch-pan-y lg:touch-none ${
        christmasEnabled
          ? "bg-gradient-to-br from-[#1f0a16]/95 via-[#07191c]/95 to-[#061411]/95 xmas-snow-bg border-amber-300/60 shadow-[0_0_45px_rgba(244,63,94,0.32),inset_0_0_32px_rgba(16,185,129,0.18)]"
          : `bg-slate-950/90 ${activeSlotTheme.frameGlowClass}`
      }`}
    >
      {/* Noel Üst Şeker Kamışı Süs Şeridi */}
      {christmasEnabled && (
        <div className="pointer-events-none absolute top-0 left-0 right-0 h-1.5 xmas-candy-stripe z-30" />
      )}

      {/* ÜST KOMPAKT DURUM & DEV SIRA GÖSTERGESİ (Mobil / Tablet / PC) */}
      <div
        className={`relative z-20 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 rounded-2xl border px-2 sm:px-3 py-1.5 backdrop-blur-md shrink-0 ${
          christmasEnabled
            ? "border-amber-300/35 bg-gradient-to-r from-rose-950/85 via-slate-900/90 to-emerald-950/85"
            : "border-white/10 bg-slate-900/90"
        }`}
      >
        {/* Sol: Oyun Başlığı */}
        <div className="flex items-center gap-2">
          <span
            className={`relative flex h-10 w-10 items-center justify-center rounded-xl border text-xl ${
              christmasEnabled
                ? "bg-gradient-to-br from-rose-600/40 to-emerald-700/40 border-amber-300/50 shadow-[0_0_14px_rgba(251,191,36,0.3)]"
                : "bg-slate-950 border-white/10"
            }`}
          >
            {gameIcon}
            {christmasEnabled && (
              <span className="absolute -top-1.5 -right-1.5 text-[11px]">🎄</span>
            )}
          </span>
          <div>
            <div className="text-xs sm:text-sm font-black text-white leading-tight">
              {gameTitle}
            </div>
            <div className="text-[10px] font-bold text-slate-400">
              {modeSubtitle}
            </div>
          </div>
          {gameKey && <HowToPlayButton gameKey={gameKey} className="ml-1" />}
        </div>

        {/* Merkez: DEV SIRA GÖSTERGESİ (Aktif Oyuncu Rengi + Avatar + Durum) */}
        {activeEntry && (
          <motion.div
            key={`turn-${activeSlotIndex}`}
            initial={{ scale: 0.9, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 26 }}
            className={`flex items-center gap-2.5 rounded-2xl border-2 px-3.5 py-1.5 shadow-lg ${activeSlotTheme.borderClass} ${activeSlotTheme.bgSoftClass}`}
          >
            <PlayerAvatar
              avatarUrl={activeEntry.seat.player.avatarUrl}
              avatar={activeEntry.seat.player.avatar}
              name={activeEntry.seat.player.name}
              className="h-9 w-9 rounded-xl bg-slate-950/60 text-2xl ring-1 ring-white/20"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-[10px] font-black uppercase tracking-wider ${activeSlotTheme.textClass}`}
                >
                  {activeSlotTheme.label} ({activeSlotTheme.colorName})
                </span>
                {isAnimating ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/25 border border-amber-400/50 px-2 py-0.5 text-[9px] font-black text-amber-200">
                    <Lock className="h-2.5 w-2.5" /> HAMLE KİLİDİ
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/25 border border-emerald-400/50 px-2 py-0.5 text-[9px] font-black text-emerald-200">
                    <Hand className="h-2.5 w-2.5" /> SIRA SENDE
                  </span>
                )}
              </div>
              <div className="text-xs sm:text-sm font-black text-white leading-tight">
                {activeEntry.seat.player.name}
                {statusBannerText ? (
                  <span className="ml-2 text-[11px] font-bold text-slate-200">
                    • {statusBannerText}
                  </span>
                ) : null}
              </div>
            </div>
          </motion.div>
        )}

        {/* Sağ: 2-4 Oyuncu Canlı Kartları */}
        <div className="flex w-full sm:w-auto items-center gap-1.5 overflow-x-auto no-scrollbar">
          {playersHud.map((item) => {
            const sTheme =
              SMARTBOARD_SLOTS[item.seat.slotIndex % SMARTBOARD_SLOTS.length];
            const isTurn = item.seat.slotIndex === activeSlotIndex;
            return (
              <div
                key={item.seat.slotIndex}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-1 transition-all ${
                  item.eliminated
                    ? "border-white/5 bg-slate-950/40 opacity-40 grayscale"
                    : isTurn
                    ? `${sTheme.borderClass} ${sTheme.bgSoftClass} scale-[1.03] shadow`
                    : "border-white/10 bg-slate-950/75"
                }`}
              >
                <PlayerAvatar
                  avatarUrl={item.seat.player.avatarUrl}
                  avatar={item.seat.player.avatar}
                  name={item.seat.player.name}
                  className="h-7 w-7 rounded-lg bg-slate-900 text-lg"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: sTheme.hex }}
                    />
                    <span className="truncate max-w-[78px] text-[11px] font-black text-white">
                      {item.seat.player.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <RollingScore
                      value={item.actionScore}
                      className={`font-black ${sTheme.textClass}`}
                    />
                    <span className="text-slate-400">• {item.statLabel}</span>
                    {item.extraBadge && (
                      <span className="rounded bg-white/10 px-1 font-bold text-amber-300">
                        {item.extraBadge}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ORTA: 16:9 ANA OYUN SAHNESİ (Sıkı Sıra Kilidi ile) */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden my-1.5">
        {children}
      </div>

      {/* ALT-YAN ERİŞİLEBİLİR KONTROL BARI (Mobil, Tablet & Akıllı Tahta) */}
      <div
        className={`relative z-20 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 rounded-2xl border px-2 sm:px-3 py-1.5 backdrop-blur-md shrink-0 ${
          christmasEnabled
            ? "border-emerald-400/30 bg-gradient-to-r from-emerald-950/85 via-slate-900/90 to-rose-950/85"
            : "border-white/10 bg-slate-900/90"
        }`}
      >
        <button
          type="button"
          onClick={onBackToHub}
          className="inline-flex min-h-[42px] sm:min-h-[50px] items-center justify-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl border border-white/15 bg-slate-950/85 hover:bg-slate-800 px-3 sm:px-4 text-xs font-extrabold text-slate-200 transition cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 text-cyan-400" />
          <span className="hidden xs:inline">Ana Menü</span>
        </button>

        {/* Oyun Özel Alt Kontroller (S / O seçimi, Tank silah barı, Zar butonu vb.) */}
        <div className="flex flex-1 items-center justify-center gap-1.5 sm:gap-2 min-w-0">
          {bottomBarContent}
        </div>

        <button
          type="button"
          onClick={onRestartWithGate}
          className="inline-flex min-h-[42px] sm:min-h-[50px] items-center justify-center gap-1.5 sm:gap-2 rounded-xl sm:rounded-2xl border border-indigo-400/35 bg-indigo-500/15 hover:bg-indigo-500/25 px-3 sm:px-4 text-xs font-extrabold text-indigo-200 transition cursor-pointer"
        >
          <RotateCcw className="h-4 w-4 text-indigo-300" />
          <span className="hidden sm:inline">Yeni Maç</span>
        </button>
      </div>

      {/* MAÇ SONU 2-4 KİŞİLİK ZAFER & ADİL PUAN DAĞILIMI EKRANI */}
      <AnimatePresence>
        {finalStandings && finalStandings.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className="w-full max-w-xl rounded-3xl border border-amber-400/40 bg-slate-900/95 p-5 sm:p-6 shadow-[0_0_60px_rgba(251,191,36,0.3)] text-center"
            >
              <div className="flex flex-wrap items-center justify-center gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/20 px-3.5 py-1 text-xs font-black uppercase tracking-wider text-amber-300">
                  <Trophy className="h-4 w-4" /> {gameTitle} • MAÇ SONUCU
                </div>
                {finalStandings[0]?.matchBotDifficulty && (() => {
                  const dCfg = getBotDifficultyConfig(
                    finalStandings[0].matchBotDifficulty
                  );
                  return (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-black ${dCfg.badgeClass}`}
                    >
                      {dCfg.icon} {dCfg.shortLabel} • {dCfg.multiplierLabel}
                    </span>
                  );
                })()}
              </div>

              {(() => {
                const champ =
                  finalStandings.find((s) => s.rank === 1) ?? finalStandings[0];
                const cTheme =
                  SMARTBOARD_SLOTS[
                    champ.slotIndex % SMARTBOARD_SLOTS.length
                  ];
                return (
                  <div className="mt-3 flex flex-col items-center">
                    <PlayerAvatar
                      avatarUrl={champ.player.avatarUrl}
                      avatar={champ.player.avatar}
                      name={champ.player.name}
                      className="h-16 w-16 rounded-2xl bg-slate-950/70 ring-2 ring-amber-400 text-4xl"
                    />
                    <h2 className="mt-1.5 text-xl sm:text-2xl font-black text-white">
                      🏆 Şampiyon: {champ.player.name}!
                    </h2>
                    <p className={`text-xs font-bold ${cTheme.textClass}`}>
                      {cTheme.label} ({cTheme.colorName}) •{" "}
                      {champ.finalScore.toLocaleString("tr-TR")} Puan Kazandı
                    </p>
                  </div>
                );
              })()}

              {/* Tüm Oyuncuların Sıralama ve Firestore Puan Tablosu */}
              <div className="mt-4 space-y-2 text-left">
                {finalStandings
                  .slice()
                  .sort((a, b) => a.rank - b.rank)
                  .map((st) => {
                    const sTheme =
                      SMARTBOARD_SLOTS[st.slotIndex % SMARTBOARD_SLOTS.length];
                    return (
                      <div
                        key={st.slotIndex}
                        className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 ${
                          st.rank === 1
                            ? "border-amber-400/60 bg-amber-500/15"
                            : "border-white/10 bg-slate-950/75"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-base font-black text-amber-300 w-7">
                            {st.rank === 1
                              ? "🥇"
                              : st.rank === 2
                              ? "🥈"
                              : st.rank === 3
                              ? "🥉"
                              : `#${st.rank}`}
                          </span>
                          <PlayerAvatar
                            avatarUrl={st.player.avatarUrl}
                            avatar={st.player.avatar}
                            name={st.player.name}
                            className="h-9 w-9 rounded-xl bg-slate-900 text-2xl ring-1 ring-white/15"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-black text-white">
                                {st.player.name}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[9px] font-black ${sTheme.badgeClass}`}
                              >
                                {sTheme.colorName}
                              </span>
                              {st.isNewPersonalBest && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-fuchsia-500/25 border border-fuchsia-400/50 px-2 py-0.5 text-[9px] font-black text-fuchsia-200">
                                  <Sparkles className="h-2.5 w-2.5" /> YENİ REKOR
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {st.statSummary ||
                                `Aksiyon: ${st.actionScore.toLocaleString(
                                  "tr-TR"
                                )} P`}
                              {st.isBot
                                ? " • Yapay Zeka Bot"
                                : " • Firestore'a Kaydedildi"}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0 pl-2">
                          <div className="text-base font-black text-amber-300 tabular-nums">
                            +{st.finalScore.toLocaleString("tr-TR")} P
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {st.rank === 1
                              ? "Şampiyonluk Bonusu Dahil"
                              : "Performans Puanı"}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onBackToHub}
                  className="min-h-[54px] flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs sm:text-sm font-extrabold text-slate-200 transition cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" /> Ana Menüye Dön
                </button>
                <button
                  type="button"
                  onClick={onRestartWithGate}
                  className="min-h-[54px] flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-xs sm:text-sm font-black text-slate-950 shadow-lg hover:brightness-110 transition cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" /> Yeni Maç Başlat (Profil Seç)
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
