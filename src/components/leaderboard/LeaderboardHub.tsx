"use client";

import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PiCrownFill as Crown } from "react-icons/pi";
import { SnowCap, WinterSprite } from "@/components/christmas/WinterDeco";
import {
  FRAME_THEMES,
  formatRelativeTime,
  getOverallRankTitle,
  isSmartboardMultiplayerGame,
  isSoloPuzzleGame,
  type ActivityFeedEvent,
  type LeaderboardTabKey,
  type PlayerDoc,
} from "@/lib/firestore";
import { sound } from "@/lib/sound";
import PlayerAvatar from "@/components/ui/PlayerAvatar";

interface LeaderboardHubProps {
  players: PlayerDoc[];
  events: ActivityFeedEvent[];
  connectionStatus: "connected" | "offline";
  initialTab?: LeaderboardTabKey;
  onSelectPlayer: (player: PlayerDoc) => void;
}

const SPRING_TAB = {
  type: "spring" as const,
  stiffness: 380,
  damping: 28,
};

const TABS: { key: LeaderboardTabKey; label: string; icon: string }[] = [
  { key: "overall", label: "Genel Toplam", icon: "🏆" },
  { key: "monopoly", label: "Monopoly 12-E", icon: "🎩" },
  { key: "azul", label: "Azul", icon: "💠" },
  { key: "splendor", label: "Splendor", icon: "💎" },
  { key: "blokus", label: "Blokus", icon: "🟦" },
  { key: "quoridor", label: "Quoridor", icon: "🧱" },
  { key: "carcassonne", label: "Carcassonne", icon: "🏰" },
  { key: "tsuro", label: "Tsuro", icon: "🐉" },
  { key: "miniRisk", label: "Mini Risk", icon: "🗺️" },
  { key: "yahtzee", label: "Yahtzee", icon: "🎲" },
  { key: "kingdomino", label: "Kingdomino", icon: "👑" },
  { key: "diceArena", label: "Zar Arenası", icon: "⚔️" },
  { key: "buckshot", label: "Buckshot Roulette", icon: "🔫" },
  { key: "liarsRoulette", label: "Blöf Ruleti", icon: "💀" },
  { key: "wireRoulette", label: "Yüksek Gerilim", icon: "⚡" },
  { key: "blockBlast", label: "Block Blast", icon: "🧱" },
  { key: "chess", label: "Satranç", icon: "♟️" },
  { key: "billiards", label: "Bilardo", icon: "🎱" },
  { key: "solitaire", label: "Solitaire", icon: "🃏" },
  { key: "sudoku", label: "Sudoku", icon: "🔢" },
  { key: "chainReaction", label: "Zincirleme Patlama", icon: "⚛️" },
  { key: "ludo", label: "Kızma Birader", icon: "🎲" },
  { key: "dotsSos", label: "Kare & SOS", icon: "✨" },
  { key: "tanks", label: "Topçu Tanklar", icon: "💥" },
  { key: "memoryMatch", label: "Hafıza Arenası", icon: "🧠" },
  { key: "game2048", label: "2048 Neon", icon: "2️⃣" },
  { key: "minesweeper", label: "Mayın Tarlası", icon: "💣" },
  { key: "wordleTr", label: "Kelime Avı TR", icon: "🔤" },
  { key: "sliding15", label: "15-Taş", icon: "🔢" },
  { key: "lightsOut", label: "Işıkları Söndür", icon: "💡" },
  { key: "nonogram", label: "Nonogram 5×5", icon: "🖼️" },
  { key: "mastermind", label: "Şifre Kırıcı", icon: "🔐" },
  { key: "simonSays", label: "Hafıza Dizisi", icon: "🎵" },
  { key: "waterSort", label: "Renk Tüpleri", icon: "🧪" },
  { key: "mathSprint", label: "Hızlı Matematik", icon: "⚡" },
];

export default function LeaderboardHub({
  players,
  events,
  connectionStatus,
  initialTab = "overall",
  onSelectPlayer,
}: LeaderboardHubProps) {
  const [activeTab, setActiveTab] = useState<LeaderboardTabKey>(initialTab);

  const playerAvatarUrlMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of players) {
      if (p.avatarUrl) map.set(p.id, p.avatarUrl);
    }
    return map;
  }, [players]);

  const getScoreForTab = (p: PlayerDoc, tab: LeaderboardTabKey): number => {
    if (tab === "overall") return p.overallBestScore ?? 0;
    return p.games?.[tab]?.highScore ?? 0;
  };

  const getSubInfoForTab = (p: PlayerDoc, tab: LeaderboardTabKey): string => {
    if (tab === "overall") {
      return getOverallRankTitle(p.overallBestScore ?? 0).title;
    }
    if (tab === "blockBlast") {
      const st = p.games?.blockBlast;
      return `${st?.gamesPlayed ?? 0} oyun • Combo x${Math.max(
        1,
        st?.maxCombo ?? 1
      )}`;
    }
    if (tab === "chess") {
      const st = p.games?.chess;
      return `${st?.wins ?? 0} Galibiyet • ${st?.gamesPlayed ?? 0} maç`;
    }
    if (tab === "billiards") {
      const st = p.games?.billiards;
      return `${st?.wins ?? 0} Galibiyet • Seri x${Math.max(
        1,
        st?.bestStreak ?? 1
      )}`;
    }
    if (tab === "solitaire") {
      const st = p.games?.solitaire;
      return `${st?.wins ?? 0} Zafer • ${st?.gamesPlayed ?? 0} oyun`;
    }
    if (tab === "sudoku") {
      const st = p.games?.sudoku;
      return `${st?.wins ?? 0} Çözüm • ${st?.gamesPlayed ?? 0} oyun`;
    }
    if (tab === "buckshot" || tab === "wireRoulette") {
      const st = p.games?.[tab];
      return `${st?.wins ?? 0} Zafer • ${st?.gamesPlayed ?? 0} düello`;
    }
    if (isSmartboardMultiplayerGame(tab)) {
      const st = p.games?.[tab];
      return `${st?.wins ?? 0} Şampiyonluk • ${st?.gamesPlayed ?? 0} maç`;
    }
    if (isSoloPuzzleGame(tab)) {
      const st = p.games?.[tab];
      return `${st?.wins ?? 0} Çözüm • ${st?.gamesPlayed ?? 0} oyun`;
    }
    return "";
  };

  const sortedPlayers = useMemo(() => {
    const copy = [...players];
    copy.sort((a, b) => {
      const sA = getScoreForTab(a, activeTab);
      const sB = getScoreForTab(b, activeTab);
      if (sB !== sA) return sB - sA;
      if (b.overallBestScore !== a.overallBestScore) {
        return b.overallBestScore - a.overallBestScore;
      }
      return b.updatedAt - a.updatedAt;
    });
    return copy;
  }, [players, activeTab]);

  const top3 = sortedPlayers.slice(0, 3);
  const rest = sortedPlayers.slice(3);

  const podium = (p: PlayerDoc | undefined, rank: 1 | 2 | 3, i: number) => {
    if (!p) return <div className="hidden sm:block" />;
    const first = rank === 1;
    return (
      <button
        type="button"
        onClick={() => onSelectPlayer(p)}
        data-first={first}
        className="hub-podium hub-spot hub-rise"
        style={{ animationDelay: `${first ? 0 : rank * 90}ms` }}
      >
        <SnowCap seed={p.id} />
        {first && <WinterSprite seed={p.id + "x"} size={40} className="pop !top-9 !left-auto !right-3" />}
        <span className="hub-eyebrow !text-[10px] flex items-center gap-1">
          {first && <Crown className="h-3 w-3 text-[var(--hub-accent)]" />}
          {rank === 1 ? "1. sıra" : rank === 2 ? "2. sıra" : "3. sıra"}
        </span>
        <PlayerAvatar
          avatarUrl={p.avatarUrl}
          avatar={p.avatar}
          name={p.name}
          className={`my-3 ${first ? "h-16 w-16 sm:h-20 sm:w-20 text-4xl" : "h-12 w-12 sm:h-14 sm:w-14 text-2xl"} rounded-2xl bg-gradient-to-br ${FRAME_THEMES[p.frameColor].bgClass} ${FRAME_THEMES[p.frameColor].ringClass}`}
        />
        <div className="w-full truncate text-sm font-semibold text-white">{p.name}</div>
        <div className={`hub-display mt-1 font-semibold tabular-nums text-white ${first ? "text-2xl" : "text-lg"}`}>
          {getScoreForTab(p, activeTab).toLocaleString("tr-TR")}
        </div>
        <div className="mt-1 w-full truncate text-[11px] text-[var(--hub-muted)]">
          {getSubInfoForTab(p, activeTab)}
        </div>
      </button>
    );
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="hub-surface flex items-center gap-3 px-4 py-2.5">
        <span className="hub-eyebrow flex shrink-0 items-center gap-2 !text-[10px]">
          <span className={`h-1.5 w-1.5 rounded-full ${connectionStatus === "connected" ? "bg-emerald-400" : "bg-amber-400"}`} />
          {connectionStatus === "connected" ? "Canlı" : "Yerel"}
        </span>
        <div className="relative flex-1 overflow-hidden whitespace-nowrap">
          {events.length > 0 ? (
            <motion.div
              animate={{ x: ["0%", "-50%"] }}
              transition={{ repeat: Infinity, ease: "linear", duration: Math.max(18, events.length * 5.5) }}
              className="inline-flex items-center gap-8 text-[13px] text-[#c4c8d6] will-change-transform"
            >
              {[...events, ...events].map((ev, idx) => (
                <span key={`${ev.id}-${idx}`} className="inline-flex items-center gap-2">
                  <PlayerAvatar
                    inline
                    avatarUrl={ev.avatarUrl || playerAvatarUrlMap.get(ev.playerId)}
                    avatar={ev.avatar || "🔥"}
                    name={ev.playerName}
                    className="h-4 w-4"
                  />
                  <span>{ev.message}</span>
                  <span className="text-[var(--hub-line-strong)]">/</span>
                </span>
              ))}
            </motion.div>
          ) : (
            <span className="text-[13px] text-[var(--hub-muted)]">
              Yeni rekorlar ve düello sonuçları burada akacak.
            </span>
          )}
        </div>
      </div>

      <div>
        <p className="hub-eyebrow">Sıralama</p>
        <h2 className="mt-2 text-2xl font-semibold text-white">Liderlik tablosu</h2>
      </div>

      <div className="hub-seg no-scrollbar max-w-full self-start overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            data-active={activeTab === t.key}
            onClick={() => {
              sound.playClick();
              setActiveTab(t.key);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {sortedPlayers.length === 0 ? (
        <div className="hub-surface p-10 text-center">
          <p className="text-base font-semibold text-white">Henüz kayıtlı skor yok</p>
          <p className="mt-1 text-sm text-[var(--hub-muted)]">
            Bir oyun seçip PIN kodunla ilk rekoru sen kır.
          </p>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            <div className="grid grid-cols-3 items-end gap-3 sm:gap-4">
              {podium(top3[1], 2, 1)}
              {podium(top3[0], 1, 0)}
              {podium(top3[2], 3, 2)}
            </div>

            {rest.length > 0 && (
              <div className="space-y-2">
                {rest.map((p, idx) => {
                  const rank = idx + 4;
                  const frame = FRAME_THEMES[p.frameColor];
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectPlayer(p)}
                      className="hub-row hub-spot hub-rise"
                      style={{ animationDelay: `${Math.min(idx, 14) * 35}ms` }}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="w-7 text-center text-sm tabular-nums text-[var(--hub-muted)]">{rank}</span>
                        <PlayerAvatar
                          avatarUrl={p.avatarUrl}
                          avatar={p.avatar}
                          name={p.name}
                          className={`h-10 w-10 rounded-xl bg-gradient-to-br ${frame.bgClass} ${frame.ringClass} text-xl`}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-white">{p.name}</div>
                          <div className="truncate text-[12px] text-[var(--hub-muted)]">
                            {getSubInfoForTab(p, activeTab)}
                            <span className="hidden sm:inline"> · {formatRelativeTime(p.updatedAt)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="hub-display shrink-0 text-base font-semibold tabular-nums text-white">
                        {getScoreForTab(p, activeTab).toLocaleString("tr-TR")}
                        <span className="ml-1 text-xs font-medium text-[var(--hub-muted)]">P</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}
