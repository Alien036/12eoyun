"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, RotateCcw, Trophy, Crown, Volume2, VolumeX } from "lucide-react";
import type {
  MultiplayerFinalStanding,
  MultiplayerGameKey,
  MultiplayerSeat,
} from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { HowToPlayButton } from "@/components/HowToPlayButton";
import {
  isBerkay1077Player,
  triggerBerkayWinCelebration,
} from "@/lib/berkayCelebration";
import { TABLETOP_PALETTES } from "./tabletopHelpers";
import PlayerAvatar from "@/components/ui/PlayerAvatar";
import { getBotDifficultyConfig } from "@/lib/aiDifficulty";
import { useChristmasTheme } from "@/lib/christmasTheme";

export interface TabletopHudPlayer {
  seat: MultiplayerSeat;
  scoreLabel: string;
  secondaryLabel?: string;
  badgeText?: string;
  eliminated?: boolean;
  extraNode?: React.ReactNode;
}

interface TabletopGameShellProps {
  gameKey: MultiplayerGameKey;
  title: string;
  icon: string;
  subtitle?: string;
  players: TabletopHudPlayer[];
  activeIndex: number;
  turnNumber?: number;
  statusText: string;
  actionBanner?: string | null;
  pendingContinue?: {
    label?: string;
    detail?: string;
    onContinue: () => void;
  } | null;
  rightPanelContent: React.ReactNode;
  centerContent: React.ReactNode;
  finalStandings: MultiplayerFinalStanding[] | null;
  onBackToHub: () => void;
  onRestartWithGate: () => void;
  leftWidthClass?: string;
  rightWidthClass?: string;
}

export function TabletopGameShell({
  gameKey,
  title,
  icon,
  subtitle,
  players,
  activeIndex,
  turnNumber,
  statusText,
  actionBanner,
  pendingContinue,
  rightPanelContent,
  centerContent,
  finalStandings,
  onBackToHub,
  onRestartWithGate,
  leftWidthClass = "w-64 xl:w-72",
  rightWidthClass = "w-72 xl:w-80",
}: TabletopGameShellProps) {
  const [muted, setMuted] = React.useState(sound.isMuted());
  const { christmasEnabled } = useChristmasTheme();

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

  const toggleSound = () => {
    const next = sound.toggleMute();
    setMuted(next);
  };

  const activePlayer = players[activeIndex];
  const activePalette =
    TABLETOP_PALETTES[activeIndex % TABLETOP_PALETTES.length];

  return (
    <div
      className={`font-monopoly-body relative flex h-dvh w-full flex-col overflow-hidden select-none touch-pan-y text-slate-900 ${
        christmasEnabled ? "bg-[#E6F1FA]" : "bg-[#EFE6D2]"
      }`}
      style={{
        backgroundImage: christmasEnabled
          ? "radial-gradient(rgba(14,116,144,0.12) 1.4px, transparent 1.4px)"
          : "radial-gradient(rgba(15,23,42,0.06) 1.2px, transparent 1.2px)",
        backgroundSize: "18px 18px",
      }}
    >
      {/* ÜST KOMPAKT BAR (Mobil / Tablet / PC uyumlu + Noel Şömine Süslemesi) */}
      <header
        className={`z-20 flex min-h-12 sm:min-h-14 shrink-0 flex-wrap items-center justify-between gap-1.5 sm:gap-2 border-b-4 px-2 sm:px-3 py-1.5 shadow-sm ${
          christmasEnabled
            ? "border-rose-900 bg-gradient-to-r from-[#FFF5F5] via-[#FFFDF7] to-[#ECFDF5]"
            : "border-slate-900 bg-[#FFFDF7]"
        }`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onBackToHub();
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border-2 border-slate-900 bg-white px-2.5 sm:px-3 py-1.5 text-xs font-extrabold text-slate-900 shadow-[0_3px_0_#0f172a] transition hover:bg-slate-100 active:translate-y-0.5 active:shadow-none shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden xs:inline">Menü</span>
          </button>

          <div
            className={`flex items-center gap-1.5 sm:gap-2 rounded-xl border-2 px-2 sm:px-3 py-1 min-w-0 ${
              christmasEnabled
                ? "border-rose-800 bg-gradient-to-r from-rose-100 to-emerald-100"
                : "border-slate-900 bg-[#FBF6E9]"
            }`}
          >
            <span className="text-base sm:text-xl shrink-0">{icon}</span>
            <h1 className="font-monopoly-title truncate text-sm sm:text-lg font-bold tracking-tight text-slate-900">
              {title}
            </h1>
            {christmasEnabled && (
              <span className="hidden sm:inline text-sm shrink-0">🎄</span>
            )}
            {subtitle && (
              <span className="hidden rounded-lg bg-slate-900/10 px-2 py-0.5 text-[11px] font-extrabold text-slate-700 md:inline-block shrink-0">
                {subtitle}
              </span>
            )}
          </div>

          <HowToPlayButton gameKey={gameKey} variant="tabletop" />
        </div>

        {/* Orta Aktif Sıra & Durum Şeridi */}
        <div className="hidden sm:flex items-center gap-2">
          {turnNumber !== undefined && (
            <span className="hidden rounded-xl border-2 border-slate-900 bg-white px-2.5 py-1 text-xs font-black text-slate-800 lg:inline-block">
              Tur {turnNumber}
            </span>
          )}
          {activePlayer && (
            <div
              className={`flex items-center gap-2 rounded-2xl border-2 border-slate-900 px-3 py-1 shadow-[0_3px_0_#0f172a] ${activePalette.softBg}`}
            >
              <span
                className={`h-3 w-3 rounded-full border border-slate-900 ${activePalette.bg}`}
              />
              <PlayerAvatar
                inline
                avatarUrl={activePlayer.seat.player.avatarUrl}
                avatar={activePlayer.seat.player.avatar}
                name={activePlayer.seat.player.name}
                className="h-5 w-5 border border-slate-900"
              />
              <span className="font-monopoly-title text-sm font-bold text-slate-900 max-w-[120px] truncate">
                {activePlayer.seat.player.name}
              </span>
              {activePlayer.seat.isBot && (
                <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-black text-white">
                  BOT
                </span>
              )}
            </div>
          )}
        </div>

        {/* Sağ Kontroller */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={toggleSound}
            aria-label="Ses"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-2 border-slate-900 bg-white text-slate-900 shadow-[0_3px_0_#0f172a] transition hover:bg-slate-100 active:translate-y-0.5 active:shadow-none"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-600" /> : <Volume2 className="h-4 w-4 text-emerald-700" />}
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onRestartWithGate();
            }}
            className="inline-flex cursor-pointer items-center gap-1 sm:gap-1.5 rounded-xl border-2 border-slate-900 bg-sky-300 px-2.5 sm:px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-[0_3px_0_#0f172a] transition hover:bg-sky-200 active:translate-y-0.5 active:shadow-none"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Yeni Oyun</span>
          </button>
        </div>
      </header>

      {/* MOBİL / TABLET / PC UYUMLU OYUN ALANI (PC: 3 Sütun | Mobil & Tablet: Dikey Akış) */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row gap-2 sm:gap-3 overflow-y-auto lg:overflow-hidden p-2 sm:p-3">
        {/* SOL SÜTUN / MOBİL ÜST ŞERİT: OYUNCULAR */}
        <aside
          className={`w-full lg:w-64 xl:w-72 ${leftWidthClass ? `lg:${leftWidthClass.split(" ")[0]}` : ""} flex shrink-0 flex-row lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible lg:overflow-y-auto no-scrollbar pb-1 lg:pb-0 lg:pr-0.5`}
        >
          {players.map((p, idx) => {
            const pal = TABLETOP_PALETTES[idx % TABLETOP_PALETTES.length];
            const isActive = idx === activeIndex && !finalStandings;
            return (
              <div
                key={p.seat.player.id + "_" + idx}
                className={`relative min-w-[185px] sm:min-w-[210px] lg:min-w-0 shrink-0 lg:shrink rounded-2xl border-2 border-slate-900 p-2 sm:p-3 transition-transform duration-150 ${
                  p.eliminated
                    ? "bg-slate-200/75 opacity-60 grayscale"
                    : isActive
                    ? `lg:scale-[1.02] ${pal.softBg} ring-2 lg:ring-4 ${pal.ring} shadow-[0_4px_0_#0f172a]`
                    : "bg-[#FFFDF7] shadow-[0_3px_0_#0f172a]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <PlayerAvatar
                      avatarUrl={p.seat.player.avatarUrl}
                      avatar={p.seat.player.avatar}
                      name={p.seat.player.name}
                      className={`h-10 w-10 rounded-xl border-2 border-slate-900 text-xl ${pal.bg} text-white shadow-inner`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-monopoly-title truncate text-base font-bold text-slate-900">
                          {p.seat.player.name}
                        </span>
                        {p.seat.isBot && (
                          <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-black text-white">
                            BOT
                          </span>
                        )}
                      </div>
                      {p.secondaryLabel && (
                        <div className="truncate text-xs font-extrabold text-slate-600">
                          {p.secondaryLabel}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-monopoly-title text-xl font-black text-slate-900">
                      {p.scoreLabel}
                    </div>
                    {p.badgeText && (
                      <div className="text-[11px] font-extrabold text-slate-600">
                        {p.badgeText}
                      </div>
                    )}
                  </div>
                </div>
                {p.extraNode && <div className="mt-2">{p.extraNode}</div>}
                {isActive && (
                  <div className="mt-2 inline-flex items-center gap-1 rounded-lg border border-slate-900/30 bg-white px-2 py-0.5 text-[11px] font-black text-slate-900">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Sıra Sende
                  </div>
                )}
              </div>
            );
          })}
        </aside>

        {/* ORTA ALAN: OYUN TAHTASI */}
        <main
          className={`relative flex min-h-[340px] sm:min-h-[440px] lg:min-h-0 min-w-0 w-full flex-1 items-center justify-center overflow-auto lg:overflow-hidden rounded-2xl sm:rounded-3xl border-4 p-2 sm:p-2.5 shadow-[0_6px_0_#0f172a] lg:shadow-[0_8px_0_#0f172a] ${
            christmasEnabled
              ? "border-emerald-900 bg-gradient-to-br from-[#F8FBFF] via-[#FFFDF7] to-[#F0FDF4]"
              : "border-slate-900 bg-[#FFFDF7]"
          }`}
        >
          {centerContent}

          {/* Hamle / Bot Açıklama Bandı (Alt orta — üst tahta kontrollerini kapatmaz) */}
          <AnimatePresence>
            {actionBanner && !pendingContinue && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.16 }}
                className="pointer-events-none absolute bottom-3 left-1/2 z-30 max-w-[90%] -translate-x-1/2 rounded-2xl border-2 border-slate-900 bg-amber-300/95 px-4 py-1.5 text-center text-xs sm:text-sm font-black text-slate-950 shadow-[0_3px_0_#0f172a]"
              >
                {actionBanner}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Sıra Bittiğinde Tahta Altında Net Onay Şeridi */}
          {pendingContinue && !finalStandings && (
            <div className="absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-2xl border-2 border-slate-900 bg-emerald-100/95 px-4 py-2 shadow-[0_5px_0_#0f172a]">
              {pendingContinue.detail && (
                <span className="max-w-xs truncate text-xs font-black text-emerald-950">
                  {pendingContinue.detail}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  pendingContinue.onContinue();
                }}
                className="font-monopoly-title shrink-0 cursor-pointer rounded-xl border-2 border-slate-900 bg-emerald-400 px-4 py-1.5 text-sm font-black text-slate-950 shadow-[0_3px_0_#0f172a] transition hover:bg-emerald-300 active:translate-y-0.5 active:shadow-none"
              >
                {pendingContinue.label || "➡️ Sırayı Geç"}
              </button>
            </div>
          )}
        </main>

        {/* SAĞ SÜTUN / MOBİL ALT PANEL: BAĞLAMSAL AKSİYONLAR & SIRA ONAYI */}
        <aside
          className={`w-full lg:w-72 xl:w-80 ${rightWidthClass ? `lg:${rightWidthClass.split(" ")[0]}` : ""} flex shrink-0 flex-col justify-between gap-2.5 sm:gap-3 rounded-2xl sm:rounded-3xl border-4 border-slate-900 bg-[#FFFDF7] p-3 sm:p-3.5 shadow-[0_6px_0_#0f172a] lg:shadow-[0_8px_0_#0f172a]`}
        >
          <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5">
            <div className="rounded-2xl border-2 border-slate-900/25 bg-[#FBF6E9] px-3 py-2">
              <div className="text-[10px] font-black uppercase tracking-wider text-amber-800">
                📌 Sıradaki Adım
              </div>
              <div className="mt-0.5 text-sm font-extrabold leading-snug text-slate-900">
                {statusText}
              </div>
            </div>
            {rightPanelContent}
          </div>

          {/* Tek Onaylı Sıra Geçiş Butonu (Bot/Oyuncu hamlesi bitince) */}
          {pendingContinue && !finalStandings && (
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="shrink-0 space-y-2 rounded-2xl border-2 border-slate-900 bg-emerald-100 p-2.5"
            >
              {pendingContinue.detail && (
                <p className="text-center text-xs font-extrabold text-emerald-950">
                  {pendingContinue.detail}
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  pendingContinue.onContinue();
                }}
                className="font-monopoly-title w-full cursor-pointer rounded-xl border-2 border-slate-900 bg-emerald-400 px-4 py-3 text-base font-black text-slate-950 shadow-[0_4px_0_#0f172a] transition hover:bg-emerald-300 active:translate-y-1 active:shadow-none"
              >
                {pendingContinue.label || "➡️ Sırayı Geç"}
              </button>
            </motion.div>
          )}
        </aside>
      </div>

      {/* MAÇ SONU ZAFER MODALI */}
      <AnimatePresence>
        {finalStandings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4"
          >
            <motion.div
              initial={{ scale: 0.88, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-xl overflow-hidden rounded-3xl border-4 border-slate-900 bg-[#FFFDF7] shadow-[0_12px_0_#0f172a]"
            >
              <div className="flex flex-wrap items-center justify-center gap-3 border-b-4 border-slate-900 bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-300 px-6 py-4">
                <Trophy className="h-8 w-8 text-amber-900" />
                <h2 className="font-monopoly-title text-2xl font-black text-slate-950">
                  Oyun Bitti — Sıralama
                </h2>
                {finalStandings[0]?.matchBotDifficulty && (() => {
                  const dCfg = getBotDifficultyConfig(
                    finalStandings[0].matchBotDifficulty
                  );
                  return (
                    <span className="rounded-full border-2 border-slate-900 bg-white px-3 py-0.5 text-xs font-black text-slate-900 shadow-sm">
                      {dCfg.icon} {dCfg.shortLabel} • {dCfg.multiplierLabel}
                    </span>
                  );
                })()}
              </div>

              <div className="space-y-2.5 p-5">
                {finalStandings
                  .slice()
                  .sort((a, b) => a.rank - b.rank)
                  .map((st) => {
                    const isWinner = st.rank === 1;
                    return (
                      <div
                        key={st.slotIndex + "_" + st.player.id}
                        className={`flex items-center justify-between rounded-2xl border-2 border-slate-900 px-4 py-3 ${
                          isWinner ? "bg-amber-100" : "bg-[#FBF6E9]"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-monopoly-title flex h-9 w-9 items-center justify-center rounded-xl border-2 border-slate-900 bg-white text-base font-black">
                            {isWinner ? (
                              <Crown className="h-5 w-5 text-amber-600" />
                            ) : (
                              `${st.rank}.`
                            )}
                          </span>
                          <PlayerAvatar
                            avatarUrl={st.player.avatarUrl}
                            avatar={st.player.avatar}
                            name={st.player.name}
                            className="h-10 w-10 rounded-xl border-2 border-slate-900 bg-white text-2xl"
                          />
                          <div>
                            <div className="font-monopoly-title text-base font-bold text-slate-900">
                              {st.player.name}
                            </div>
                            {st.statSummary && (
                              <div className="text-xs font-extrabold text-slate-600">
                                {st.statSummary}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="font-monopoly-title text-lg font-black text-emerald-800">
                            {st.finalScore.toLocaleString("tr-TR")} P
                          </div>
                          {st.isNewPersonalBest && (
                            <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-black text-white">
                              YENİ REKOR!
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                <div className="grid grid-cols-2 gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onBackToHub();
                    }}
                    className="font-monopoly-title cursor-pointer rounded-2xl border-2 border-slate-900 bg-slate-200 px-4 py-3 text-base font-bold text-slate-900 shadow-[0_4px_0_#0f172a] transition hover:bg-slate-300 active:translate-y-1 active:shadow-none"
                  >
                    🏠 Ana Menü
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onRestartWithGate();
                    }}
                    className="font-monopoly-title cursor-pointer rounded-2xl border-2 border-slate-900 bg-emerald-400 px-4 py-3 text-base font-bold text-slate-950 shadow-[0_4px_0_#0f172a] transition hover:bg-emerald-300 active:translate-y-1 active:shadow-none"
                  >
                    🔄 Tekrar Oyna
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
