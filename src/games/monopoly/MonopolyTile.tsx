"use client";

import React from "react";
import { motion } from "framer-motion";
import { getTileGridPosition } from "@/data/monopolyBoard";
import type {
  MonopolyPlayerState,
  MonopolyTile as MonopolyTileData,
  PropertyOwnership,
} from "@/types/monopoly";

interface MonopolyTileProps {
  tile: MonopolyTileData;
  ownership?: PropertyOwnership;
  ownerPlayer?: MonopolyPlayerState;
  playersOnTile: MonopolyPlayerState[];
  isSelected: boolean;
  isHighlighted: boolean;
  isSteppingHere: boolean;
  isTrailTile: boolean;
  movingSlotIndex: number | null;
  onSelectTile: (tileIndex: number) => void;
}

export default function MonopolyTile({
  tile,
  ownership,
  ownerPlayer,
  playersOnTile,
  isSelected,
  isHighlighted,
  isSteppingHere,
  isTrailTile,
  movingSlotIndex,
  onSelectTile,
}: MonopolyTileProps) {
  const pos = getTileGridPosition(tile.index);
  const isCorner = pos.side === "corner";
  const houses = ownership?.houses ?? 0;
  const isMortgaged = Boolean(ownership?.mortgaged);
  const isHorizontalSide = pos.side === "left" || pos.side === "right";

  // Sahiplik şeridi (karenin dış kenarında sahibinin renginde parlak şerit)
  const ownerStripPlacement =
    pos.side === "bottom"
      ? "bottom-0 left-0 right-0 h-2"
      : pos.side === "top"
      ? "top-0 left-0 right-0 h-2"
      : pos.side === "left"
      ? "top-0 bottom-0 left-0 w-2"
      : pos.side === "right"
      ? "top-0 bottom-0 right-0 w-2"
      : "bottom-0 left-0 right-0 h-2";

  // Merkeze bakan sabit renk şeridi bileşeni (%22 sabit alan kaplar, içine yazı taşmaz)
  const renderColorBar = () => {
    if (!tile.colorHex || isCorner) return null;
    const barSizeClass =
      pos.side === "bottom"
        ? "h-[22%] w-full border-b-[1.5px] border-slate-900"
        : pos.side === "top"
        ? "h-[22%] w-full border-t-[1.5px] border-slate-900"
        : pos.side === "left"
        ? "w-[22%] h-full border-l-[1.5px] border-slate-900"
        : "w-[22%] h-full border-r-[1.5px] border-slate-900";

    return (
      <div
        className={`${barSizeClass} shrink-0 flex items-center justify-center overflow-hidden`}
        style={{ backgroundColor: tile.colorHex }}
      >
        {houses === 5 ? (
          <span
            title="Otel Kurulu"
            className="rounded bg-rose-600 px-1 text-[8px] font-black text-white border border-white leading-none shadow-sm"
          >
            🏨
          </span>
        ) : houses > 0 ? (
          <div
            className={`flex ${
              isHorizontalSide ? "flex-col" : "flex-row"
            } items-center justify-center gap-0.5`}
          >
            {Array.from({ length: houses }).map((_, idx) => (
              <span
                key={idx}
                title={`${houses} Ev`}
                className="h-2.5 w-2.5 rounded-[2px] bg-emerald-400 border border-slate-950 shadow-sm"
              />
            ))}
          </div>
        ) : null}
      </div>
    );
  };

  // Cadde Adı, İkon ve Fiyat Gövdesi (Uzaktan akıllı tahtada rahat okunması için büyütüldü)
  const renderTileBody = () => {
    const priceTag = tile.price ? (
      <span className="font-monopoly-title shrink-0 text-[10px] sm:text-[11px] font-black text-slate-900 tabular-nums leading-none">
        ₺{tile.price}
      </span>
    ) : tile.taxAmount ? (
      <span className="font-monopoly-title shrink-0 text-[9.5px] sm:text-[11px] font-black text-rose-700 tabular-nums leading-none">
        -₺{tile.taxAmount}
      </span>
    ) : null;

    const nameTag = (
      <span className="font-monopoly-title w-full px-0.5 text-[10.5px] sm:text-[12px] font-extrabold tracking-tight leading-none text-slate-950 text-center break-words line-clamp-2">
        {tile.shortName}
      </span>
    );

    const specialIcon = !tile.colorHex ? (
      <div className="shrink-0 flex items-center justify-center leading-none">
        {tile.type === "chance" ? (
          <span className="font-monopoly-title text-base sm:text-xl font-black text-orange-600 leading-none">
            ?
          </span>
        ) : tile.type === "community" ? (
          <span className="text-xs sm:text-base leading-none">📦</span>
        ) : (
          <span className="text-xs sm:text-base leading-none">{tile.icon}</span>
        )}
      </div>
    ) : null;

    return (
      <div className="flex-1 min-w-0 min-h-0 w-full h-full flex flex-col items-center justify-between px-0.5 py-1 overflow-hidden">
        {pos.side === "top" ? (
          <>
            {priceTag}
            {specialIcon}
            {nameTag}
          </>
        ) : (
          <>
            {nameTag}
            {specialIcon}
            {priceTag}
          </>
        )}
      </div>
    );
  };

  return (
    <button
      type="button"
      onClick={() => onSelectTile(tile.index)}
      style={{
        gridRow: pos.row,
        gridColumn: pos.col,
        backgroundColor: isSteppingHere
          ? "#FEF08A"
          : isTrailTile
          ? "#E9F5BE"
          : isSelected
          ? "#FEF08A"
          : isHighlighted
          ? "#B6E3BE"
          : "#CDE6D0",
      }}
      className={`group relative flex ${
        isHorizontalSide ? "flex-row" : "flex-col"
      } items-stretch justify-between overflow-hidden border-[1.5px] border-slate-900 transition-all duration-150 select-none cursor-pointer font-monopoly-body ${
        isSteppingHere
          ? "z-30 ring-4 ring-yellow-400 shadow-[0_0_22px_rgba(250,204,21,0.95)] scale-[1.03]"
          : isSelected
          ? "z-20 ring-4 ring-amber-500 shadow-lg"
          : isTrailTile
          ? "z-10 ring-2 ring-yellow-400/80"
          : isHighlighted
          ? "z-10 ring-2 ring-emerald-700"
          : "hover:brightness-95"
      }`}
    >
      {/* Sahibinin Renginde Parlak Sahiplik Şeridi */}
      {ownerPlayer && (
        <div
          className={`absolute ${ownerStripPlacement} z-10 pointer-events-none`}
          style={{
            backgroundColor: ownerPlayer.colorHex,
          }}
        />
      )}

      {/* İpotek Damgası */}
      {isMortgaged && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-rose-900/50 pointer-events-none">
          <span className="rounded bg-rose-600 border border-slate-900 px-1 py-0.5 text-[8px] font-black uppercase text-white -rotate-12">
            İPOTEK
          </span>
        </div>
      )}

      {/* 4 Köşe veya Ara Kare Düzeni */}
      {isCorner ? (
        <div className="relative z-0 flex h-full w-full flex-col items-center justify-between p-1 text-center">
          {tile.index === 0 && (
            <div className="flex h-full w-full flex-col items-center justify-between rounded-lg bg-[#DDF0DF] p-1">
              <span className="text-[8.5px] sm:text-[9.5px] font-black uppercase text-emerald-900 leading-tight">
                GEÇERKEN +₺200
              </span>
              <div className="font-monopoly-title text-sm sm:text-lg font-black text-rose-600 -rotate-12">
                BAŞLA!
              </div>
              <div className="rounded-full bg-rose-600 border border-slate-900 px-2 py-0.2 text-[8.5px] font-black text-white">
                ⬅️ GO
              </div>
            </div>
          )}

          {tile.index === 10 && (
            <div className="relative flex h-full w-full flex-col justify-between">
              <div className="ml-auto flex h-[68%] w-[70%] flex-col items-center justify-center rounded-bl-xl border-b-2 border-l-2 border-slate-900 bg-orange-400 p-0.5">
                <span className="text-xs sm:text-sm leading-none">⛓️</span>
                <span className="font-monopoly-title text-[8.5px] sm:text-[10px] font-black uppercase text-slate-950 leading-none mt-0.5">
                  KODES
                </span>
              </div>
              <span className="text-[8px] sm:text-[9.5px] font-black uppercase text-slate-900 leading-none pb-0.5">
                ZİYARET
              </span>
            </div>
          )}

          {tile.index === 20 && (
            <div className="flex h-full w-full flex-col items-center justify-between rounded-lg bg-[#DDF0DF] p-1">
              <span className="font-monopoly-title text-[8.5px] sm:text-[10px] font-black uppercase text-slate-900 leading-none">
                ÜCRETSİZ
              </span>
              <span className="text-xl sm:text-2xl leading-none">🚗</span>
              <span className="font-monopoly-title text-[8.5px] sm:text-[10px] font-black uppercase text-rose-700 leading-none">
                OTOPARK
              </span>
            </div>
          )}

          {tile.index === 30 && (
            <div className="flex h-full w-full flex-col items-center justify-between rounded-lg bg-[#DDF0DF] p-1">
              <span className="font-monopoly-title text-[8.5px] sm:text-[10px] font-black uppercase text-slate-900 leading-none">
                DOĞRUDAN
              </span>
              <span className="text-xl sm:text-2xl leading-none">👮</span>
              <span className="font-monopoly-title text-[8.5px] sm:text-[10px] font-black uppercase text-rose-700 leading-none">
                KODESE GİR
              </span>
            </div>
          )}
        </div>
      ) : (
        <>
          {(pos.side === "bottom" || pos.side === "right") && renderColorBar()}
          {renderTileBody()}
          {(pos.side === "top" || pos.side === "left") && renderColorBar()}
        </>
      )}

      {/* Kare Üzerindeki Oyuncu Piyonları (Büyük, Belirgin Gölgeli ve Zıplayarak İlerleyen) */}
      {playersOnTile.length > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-1 z-30 flex flex-wrap items-center justify-center gap-0.5 px-0.5">
          {playersOnTile.map((p) => {
            const isHopping = movingSlotIndex === p.slotIndex;
            return (
              <motion.div
                key={p.slotIndex}
                layoutId={`monopoly-token-${p.slotIndex}`}
                initial={{ scale: 0.85, y: -16 }}
                animate={{
                  scale: isHopping ? [1, 1.42, 1.15] : 1,
                  y: isHopping ? [0, -18, 0] : 0,
                }}
                transition={{
                  layout: {
                    type: "spring",
                    stiffness: 190,
                    damping: 20,
                  },
                  duration: 0.42,
                }}
                style={{
                  backgroundColor: p.colorHex,
                }}
                className={`${
                  playersOnTile.length > 1
                    ? "h-5 w-5 sm:h-6 sm:w-6 text-xs"
                    : "h-7 w-7 sm:h-8 sm:w-8 text-sm sm:text-base"
                } flex items-center justify-center rounded-full border-2 border-slate-950 leading-none ${
                  isHopping
                    ? "ring-4 ring-yellow-300 shadow-[0_6px_0_#0f172a,0_10px_18px_rgba(0,0,0,0.65)]"
                    : "shadow-[0_3px_0_#0f172a,0_5px_10px_rgba(0,0,0,0.45)]"
                }`}
                title={`${p.playerDoc.name} (${p.tokenLabel})`}
              >
                <span className="drop-shadow">{p.tokenEmoji}</span>
              </motion.div>
            );
          })}
        </div>
      )}
    </button>
  );
}
