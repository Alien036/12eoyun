"use client";

import React from "react";
import { motion } from "framer-motion";
import { ArrowLeft, RotateCcw, Palette } from "lucide-react";
import { HowToPlayButton } from "@/components/HowToPlayButton";
import PlayerAvatar from "@/components/ui/PlayerAvatar";
import { MONOPOLY_BOARD_TILES } from "@/data/monopolyBoard";
import { getPlayerOwnedTileIndices } from "@/lib/monopolyEngine";
import type {
  MonopolyGameMode,
  MonopolyPlayerState,
  PropertyOwnership,
} from "@/types/monopoly";

interface PlayerPanelProps {
  players: MonopolyPlayerState[];
  activeSlotIndex: number;
  ownerships: Record<number, PropertyOwnership>;
  mode: MonopolyGameMode;
  currentRound: number;
  maxRounds: number;
  onBackToHub: () => void;
  onRestartWithGate: () => void;
  onOpenTokenCustomize: () => void;
  onSelectTile: (tileIndex: number) => void;
}

export default function PlayerPanel({
  players,
  activeSlotIndex,
  ownerships,
  mode,
  currentRound,
  maxRounds,
  onBackToHub,
  onRestartWithGate,
  onOpenTokenCustomize,
  onSelectTile,
}: PlayerPanelProps) {
  return (
    <aside className="font-monopoly-body flex w-full h-auto lg:h-[calc(100dvh-1.5rem)] lg:w-[22%] lg:min-w-[240px] lg:max-w-[335px] shrink-0 flex-col justify-between gap-2 rounded-2xl sm:rounded-3xl border-[3px] border-slate-900 bg-[#FBF6E9] p-2.5 sm:p-3 text-slate-900 shadow-[0_6px_0_#0f172a] lg:shadow-[0_8px_0_#0f172a] select-none">
      {/* Üst Başlık & Piyon Seçimi */}
      <div className="flex items-center justify-between rounded-2xl border-2 border-slate-900 bg-[#CDE6D0] px-3 py-2 shadow-[0_3px_0_#0f172a] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-slate-900 bg-rose-500 text-lg shadow-[0_2px_0_#0f172a]">
            🎩
          </span>
          <div className="min-w-0">
            <h1 className="font-monopoly-title truncate text-base font-black text-slate-950 leading-tight">
              Monopoly 12-E
            </h1>
            <p className="text-xs font-extrabold text-emerald-900">
              {mode === "fast15"
                ? `Teneffüs • Tur ${currentRound}/${maxRounds}`
                : `Klasik • Tur ${currentRound}`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenTokenCustomize}
          title="Piyon & Renk Seç"
          className="font-monopoly-title flex h-9 items-center gap-1 rounded-xl border-2 border-slate-900 bg-amber-300 hover:bg-amber-200 px-2.5 text-xs font-bold text-slate-950 shadow-[0_3px_0_#0f172a] active:translate-y-0.5 active:shadow-none transition cursor-pointer"
        >
          <Palette className="h-3.5 w-3.5" />
          <span>Piyon</span>
        </button>
      </div>

      {/* Büyük ve Kontrastlı Oyuncu Kartları: Avatar + Büyük İsim (text-lg font-extrabold) + Büyük Nakit */}
      <div className="my-2.5 flex-1 space-y-2.5 overflow-y-auto pr-0.5 min-h-0">
        {players.map((p) => {
          const isTurn = p.slotIndex === activeSlotIndex && !p.bankrupt;
          const ownedIndices = getPlayerOwnedTileIndices(
            ownerships,
            p.slotIndex
          );

          return (
            <motion.div
              key={p.slotIndex}
              animate={isTurn ? { scale: 1.015 } : { scale: 1 }}
              style={{
                backgroundColor: p.bankrupt
                  ? "#E2E8F0"
                  : isTurn
                  ? "#FFF3B0"
                  : "#FFFFFF",
              }}
              className={`relative flex flex-col justify-between rounded-2xl border-2 border-slate-900 p-3 transition-all ${
                p.bankrupt
                  ? "opacity-50 grayscale"
                  : isTurn
                  ? "ring-4 ring-amber-400 shadow-[0_5px_0_#0f172a]"
                  : "shadow-[0_3px_0_#0f172a]"
              }`}
            >
              {/* Sol Renk Şeridi */}
              <div
                className="absolute left-0 top-0 bottom-0 w-3 rounded-l-xl border-r-2 border-slate-900"
                style={{ backgroundColor: p.colorHex }}
              />

              {/* Üst Satır: Avatar + Büyük İsim + Büyük ve Net Nakit Parası */}
              <div className="flex items-center justify-between gap-2 pl-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-slate-900 text-2xl shadow-[0_2px_0_#0f172a]"
                    style={{ backgroundColor: `${p.colorHex}55` }}
                  >
                    <PlayerAvatar
                      avatarUrl={p.playerDoc.avatarUrl}
                      avatar={p.playerDoc.avatar}
                      name={p.playerDoc.name}
                      className="h-full w-full rounded-[10px] text-2xl"
                    />
                    <span
                      className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-slate-900 text-xs shadow"
                      style={{ backgroundColor: p.colorHex }}
                    >
                      {p.tokenEmoji}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="font-monopoly-title truncate text-lg font-extrabold text-slate-950 leading-tight">
                      {p.playerDoc.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs font-black text-slate-700">
                      <span>🏠 {ownedIndices.length} Mülk</span>
                      {p.inJail && !p.bankrupt && (
                        <span className="text-orange-800">• 🚔 Kodeste</span>
                      )}
                      {p.bankrupt && (
                        <span className="text-rose-700">• İflas</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Büyük ve Kontrastlı Nakit */}
                <div
                  className={`font-monopoly-title shrink-0 text-xl sm:text-2xl font-black tabular-nums ${
                    p.cash < 0 ? "text-rose-700" : "text-emerald-800"
                  }`}
                >
                  ₺{p.cash.toLocaleString("tr-TR")}
                </div>
              </div>

              {/* Alt Satır: Sahip Olduğu Mülklerin Büyük Renk Noktaları */}
              {ownedIndices.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pt-2 pl-2.5 border-t border-slate-900/15">
                  {ownedIndices.map((tIdx) => {
                    const tile = MONOPOLY_BOARD_TILES[tIdx];
                    const dotColor =
                      tile?.colorHex ??
                      (tile?.type === "station" ? "#334155" : "#0284c7");
                    return (
                      <button
                        key={tIdx}
                        type="button"
                        onClick={() => onSelectTile(tIdx)}
                        title={tile?.name}
                        style={{ backgroundColor: dotColor }}
                        className="h-4 w-4 rounded-full border-2 border-slate-900 shadow-sm hover:scale-125 transition-transform cursor-pointer"
                      />
                    );
                  })}
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Alt Kontrol Butonları: Ana Menü, Nasıl Oynanır & Yeni Maç */}
      <div className="space-y-2 pt-2 border-t-2 border-slate-900/15 shrink-0">
        <HowToPlayButton
          gameKey="monopoly"
          variant="tabletop"
          className="w-full justify-center py-2"
        />
        <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onBackToHub}
          className="font-monopoly-title flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-800 bg-white hover:bg-slate-100 px-2.5 text-xs font-bold text-slate-900 shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 text-rose-600" />
          <span>Ana Menü</span>
        </button>
        <button
          type="button"
          onClick={onRestartWithGate}
          className="font-monopoly-title flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-800 bg-sky-200 hover:bg-sky-300 px-2.5 text-xs font-bold text-slate-950 shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
        >
          <RotateCcw className="h-4 w-4 text-slate-900" />
          <span>Yeni Maç</span>
        </button>
        </div>
      </div>
    </aside>
  );
}
