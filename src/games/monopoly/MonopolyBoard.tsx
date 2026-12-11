"use client";

import { useChristmasTheme } from "@/lib/christmasTheme";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles } from "lucide-react";
import { MONOPOLY_BOARD_TILES } from "@/data/monopolyBoard";
import type {
  MonopolyGameMode,
  MonopolyPlayerState,
  PropertyOwnership,
} from "@/types/monopoly";
import MonopolyTile from "./MonopolyTile";

interface MonopolyBoardProps {
  mode: MonopolyGameMode;
  currentRound: number;
  maxRounds: number;
  players: MonopolyPlayerState[];
  activePlayer: MonopolyPlayerState;
  ownerships: Record<number, PropertyOwnership>;
  selectedTileIndex: number | null;
  steppingTileIndex: number | null;
  trailTileIndices: number[];
  movingSlotIndex: number | null;
  dice: [number, number];
  diceRollKey: number;
  isRolling: boolean;
  showDiceOverlay: boolean;
  botAnnouncement: string | null;
  turnTransitionName: string | null;
  statusBanner: string;
  onSelectTile: (tileIndex: number) => void;
}

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function TabletopDie({
  value,
  rollKey,
  isRolling,
  index,
}: {
  value: number;
  rollKey: number;
  isRolling: boolean;
  index: number;
}) {
  const pips = PIP_LAYOUTS[value] || PIP_LAYOUTS[6];
  return (
    <motion.div
      key={`${rollKey}_${index}`}
      animate={
        isRolling
          ? {
              rotate:
                index === 0
                  ? [0, -35, 42, -28, 36, -18, 0]
                  : [0, 38, -40, 32, -26, 15, 0],
              scale: [1, 1.22, 0.92, 1.18, 0.95, 1.08, 1],
              y: [0, -24, 6, -18, 4, -10, 0],
            }
          : { rotate: index === 0 ? -4 : 5, scale: 1, y: 0 }
      }
      transition={{ duration: 1.15, ease: "easeInOut" }}
      className="grid h-16 w-16 sm:h-20 sm:w-20 grid-cols-3 grid-rows-3 place-items-center rounded-2xl border-[3px] border-slate-900 bg-white p-2.5 shadow-[0_6px_0_#0f172a,0_10px_20px_rgba(0,0,0,0.3)]"
    >
      {Array.from({ length: 9 }).map((_, idx) => {
        const show = pips.includes(idx);
        return (
          <span
            key={idx}
            className={`h-3 w-3 sm:h-3.5 sm:w-3.5 rounded-full transition-transform ${
              show
                ? value === 6 || value === 1
                  ? "bg-rose-600 scale-100"
                  : "bg-slate-900 scale-100"
                : "scale-0"
            }`}
          />
        );
      })}
    </motion.div>
  );
}

export default function MonopolyBoard({
  mode,
  currentRound,
  maxRounds,
  players,
  activePlayer,
  ownerships,
  selectedTileIndex,
  steppingTileIndex,
  trailTileIndices,
  movingSlotIndex,
  dice,
  diceRollKey,
  isRolling,
  showDiceOverlay,
  botAnnouncement,
  turnTransitionName,
  statusBanner,
  onSelectTile,
}: MonopolyBoardProps) {
  const { christmasEnabled } = useChristmasTheme();
  const isDoubles = dice[0] === dice[1];

  return (
    <div className="relative flex h-[calc(100vh-1.5rem)] max-h-full aspect-square items-center justify-center rounded-3xl border-4 border-slate-900 bg-[#2C3E35] p-1.5 shadow-[0_10px_0_#0f172a,0_20px_45px_rgba(0,0,0,0.45)] select-none">
      {/* 11x11 Klasik Açık Nane Yeşili (#CDE6D0) Monopoly Tahtası (4 Köşe %13.2, Ara Kareler 1fr) */}
      <div
        className="grid h-full w-full overflow-hidden rounded-2xl border-2 border-slate-900 bg-[#CDE6D0]"
        style={{
          gridTemplateColumns: "13.2% repeat(9, 1fr) 13.2%",
          gridTemplateRows: "13.2% repeat(9, 1fr) 13.2%",
        }}
      >
        {MONOPOLY_BOARD_TILES.map((tile) => {
          const own = ownerships[tile.index];
          const ownerPlayer =
            own && own.ownerSlot !== null
              ? players.find((p) => p.slotIndex === own.ownerSlot)
              : undefined;
          const playersOnTile = players.filter(
            (p) => !p.bankrupt && p.position === tile.index
          );
          const isHighlighted = activePlayer.position === tile.index;
          const isSteppingHere = steppingTileIndex === tile.index;
          const isTrailTile =
            !isSteppingHere && trailTileIndices.includes(tile.index);

          return (
            <MonopolyTile
              key={tile.index}
              tile={tile}
              ownership={own}
              ownerPlayer={ownerPlayer}
              playersOnTile={playersOnTile}
              isSelected={selectedTileIndex === tile.index}
              isHighlighted={isHighlighted}
              isSteppingHere={isSteppingHere}
              isTrailTile={isTrailTile}
              movingSlotIndex={movingSlotIndex}
              onSelectTile={onSelectTile}
            />
          );
        })}

        {/* TAHTANIN ORTASINDAKİ KLASİK NANE YEŞİLİ (#CDE6D0) VEYA NOEL KARLI MERKEZ ALAN */}
        <div
          style={{
            gridRow: "2 / 11",
            gridColumn: "2 / 11",
          }}
          className={`relative flex flex-col justify-between overflow-hidden p-3 sm:p-4 border-2 border-slate-900 ${
            christmasEnabled
              ? "bg-gradient-to-br from-[#E0F2FE] via-[#F0FDF4] to-[#FFE4E6]"
              : "bg-[#CDE6D0]"
          }`}
        >
          {/* Klasik Masa Oyunu İç Çerçeve Çizgisi */}
          <div className="pointer-events-none absolute inset-2.5 rounded-xl border-2 border-slate-900/25" />

          {/* 1. SOL ÜST ÇAPRAZ: Klasik Mavi KAMU FONU Kart Yuvası */}
          <div className="pointer-events-none absolute left-6 top-10 sm:left-9 sm:top-14 -rotate-[35deg]">
            <div className="flex h-20 w-32 sm:h-24 sm:w-40 flex-col items-center justify-center rounded-xl border-[3px] border-dashed border-slate-900 bg-sky-300/90 p-2 text-center shadow-[0_4px_0_#0f172a]">
              <span className="text-xl sm:text-2xl leading-none">📦</span>
              <span className="font-monopoly-title mt-1 text-xs sm:text-sm font-black uppercase tracking-wider text-slate-950">
                KAMU FONU
              </span>
            </div>
          </div>

          {/* 2. SAĞ ALT ÇAPRAZ: Klasik Turuncu ŞANS Kart Yuvası */}
          <div className="pointer-events-none absolute right-6 bottom-12 sm:right-9 sm:bottom-16 -rotate-[35deg]">
            <div className="flex h-20 w-32 sm:h-24 sm:w-40 flex-col items-center justify-center rounded-xl border-[3px] border-dashed border-slate-900 bg-orange-300/95 p-2 text-center shadow-[0_4px_0_#0f172a]">
              <span className="font-monopoly-title text-2xl sm:text-3xl font-black leading-none text-rose-700 drop-shadow-[1px_1px_0_#fff]">
                ?
              </span>
              <span className="font-monopoly-title mt-0.5 text-xs sm:text-sm font-black uppercase tracking-wider text-slate-950">
                ŞANS
              </span>
            </div>
          </div>

          {/* 3. TAM ORTADA ÇAPRAZ: Kırmızı Gölgeli Klasik "MONOPOLY" Bandı */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="-rotate-[32deg] flex flex-col items-center">
              <div className="rounded-2xl border-4 border-white bg-rose-600 px-6 py-2 sm:px-10 sm:py-3 shadow-[0_7px_0_#0f172a,0_12px_25px_rgba(0,0,0,0.3)] ring-4 ring-slate-900">
                <div className="font-monopoly-title text-2xl sm:text-4xl xl:text-5xl font-black tracking-widest text-white drop-shadow-[2px_3px_0_#0f172a]">
                  MONOPOLY
                </div>
              </div>
              <div className="mt-1.5 rounded-full border-2 border-slate-900 bg-amber-300 px-3.5 py-0.5 font-monopoly-title text-[10px] sm:text-xs font-black uppercase tracking-wider text-slate-950 shadow-[0_3px_0_#0f172a]">
                {christmasEnabled ? "🎄 12-E NOEL İSTANBUL ❄️" : "🎩 12-E İSTANBUL 🎩"}
              </div>
            </div>
          </div>

          {/* ÜST KÜÇÜK TUR ETİKETİ */}
          <div className="relative z-10 flex items-center justify-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-slate-900 bg-[#FFFDF7] px-3.5 py-1 font-monopoly-title text-xs sm:text-sm font-black text-slate-900 shadow-[0_3px_0_#0f172a]">
              <Sparkles className="h-4 w-4 text-amber-500" />
              <span>
                {mode === "fast15"
                  ? `Teneffüs Modu • Tur ${currentRound} / ${maxRounds}`
                  : `Klasik Mod • Tur ${currentRound}`}
              </span>
            </div>
          </div>

          {/* ORTA GEÇİCİ ANİMASYON KATMANI: Sıra Geçişi, Bot Hamle Özeti veya 900ms Zar Gösterimi */}
          <div className="relative z-20 my-auto flex flex-col items-center justify-center pointer-events-none">
            <AnimatePresence mode="wait">
              {turnTransitionName ? (
                <motion.div
                  key={`turn_banner_${turnTransitionName}`}
                  initial={{ scale: 0.7, opacity: 0, y: 12 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.8, opacity: 0, y: -10 }}
                  className="rounded-3xl border-4 border-slate-900 bg-amber-300 px-7 py-4 text-center shadow-[0_8px_0_#0f172a]"
                >
                  <div className="font-monopoly-title text-xl sm:text-3xl font-black text-slate-950">
                    🎯 Sıra Sende: {turnTransitionName}!
                  </div>
                </motion.div>
              ) : isRolling || showDiceOverlay ? (
                <motion.div
                  key="active_dice_tray"
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.8, opacity: 0 }}
                  className="flex flex-col items-center gap-2.5 rounded-3xl border-4 border-slate-900 bg-[#FFFDF7] px-7 py-5 shadow-[0_8px_0_#0f172a]"
                >
                  <div className="flex items-center gap-5">
                    <TabletopDie
                      value={dice[0]}
                      rollKey={diceRollKey}
                      isRolling={isRolling}
                      index={0}
                    />
                    <TabletopDie
                      value={dice[1]}
                      rollKey={diceRollKey}
                      isRolling={isRolling}
                      index={1}
                    />
                  </div>
                  <div className="font-monopoly-title text-base sm:text-lg font-black text-slate-950">
                    {isRolling ? (
                      <span className="text-amber-600">
                        🎲 Zarlar Yuvarlanıyor...
                      </span>
                    ) : (
                      <span>
                        Zar Sonucu:{" "}
                        <strong className="text-rose-600 text-xl sm:text-2xl">
                          {dice[0]} + {dice[1]} = {dice[0] + dice[1]}
                        </strong>
                        {isDoubles ? " (ÇİFT ZAR! 🎉)" : ""}
                      </span>
                    )}
                  </div>
                </motion.div>
              ) : botAnnouncement ? (
                <motion.div
                  key={`bot_msg_${botAnnouncement}`}
                  initial={{ scale: 0.85, opacity: 0, y: 10 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.85, opacity: 0 }}
                  className="max-w-sm sm:max-w-md rounded-3xl border-4 border-slate-900 bg-[#FFFDF7] px-6 py-4 text-center shadow-[0_8px_0_#0f172a]"
                >
                  <div className="font-monopoly-title text-base sm:text-lg font-black text-slate-950 leading-snug">
                    {botAnnouncement}
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          {/* ORTA ALT TEK SATIRLIK BÜYÜK VE NET KONUŞMA BALONU */}
          <div className="relative z-10 mx-auto w-full max-w-lg">
            <div className="flex items-center justify-center rounded-2xl border-2 border-slate-900 bg-[#FFFDF7] px-4 py-2.5 text-center shadow-[0_4px_0_#0f172a]">
              <div className="font-monopoly-title truncate text-sm sm:text-base font-black text-slate-950">
                {statusBanner}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
