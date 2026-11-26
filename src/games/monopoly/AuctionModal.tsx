"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Gavel, TrendingUp, XCircle } from "lucide-react";
import { COLOR_GROUP_META, MONOPOLY_BOARD_TILES } from "@/data/monopolyBoard";
import type {
  MonopolyAuctionState,
  MonopolyPlayerState,
} from "@/types/monopoly";

interface AuctionModalProps {
  auction: MonopolyAuctionState | null;
  players: MonopolyPlayerState[];
  onRaiseBid: (amountToAdd: number) => void;
  onPassAuction: () => void;
}

export default function AuctionModal({
  auction,
  players,
  onRaiseBid,
  onPassAuction,
}: AuctionModalProps) {
  if (!auction) return null;

  const tile = MONOPOLY_BOARD_TILES[auction.tileIndex];
  const activeBidder = players.find(
    (p) => p.slotIndex === auction.activeBidderSlot
  );
  const highestBidder =
    auction.highestBidderSlot !== null
      ? players.find((p) => p.slotIndex === auction.highestBidderSlot)
      : undefined;

  const isBotBidder = Boolean(activeBidder?.isBot);
  const bidderCash = activeBidder?.cash ?? 0;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="font-monopoly-body fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 select-none"
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 18 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 18 }}
          className="w-full max-w-lg rounded-3xl border-4 border-slate-900 bg-[#FFFDF7] p-5 shadow-[0_10px_0_#0f172a] text-slate-900"
        >
          {/* Üst Başlık */}
          <div className="flex items-center justify-between border-b-2 border-slate-900/15 pb-3">
            <div className="font-monopoly-title inline-flex items-center gap-2 rounded-full border-2 border-slate-900 bg-amber-300 px-3.5 py-1 text-xs font-black uppercase text-slate-950 shadow-[0_2px_0_#0f172a]">
              <Gavel className="h-4 w-4" /> 🔨 Kapış Kapış İhale!
            </div>
            <span className="text-xs font-extrabold text-slate-600">
              Normal Fiyatı:{" "}
              <strong className="text-slate-950">₺{tile?.price}</strong>
            </span>
          </div>

          {/* İhaledeki Mülk Özeti */}
          {tile && (
            <div
              className="mt-3 rounded-2xl border-2 border-slate-900 p-3.5 text-center shadow-[0_4px_0_#0f172a]"
              style={{
                backgroundColor: tile.colorHex ?? "#FDE047",
              }}
            >
              <div className="font-monopoly-title inline-block rounded-full border border-slate-900 bg-white/85 px-2.5 py-0.5 text-[10px] font-black uppercase text-slate-950">
                {tile.colorGroup
                  ? COLOR_GROUP_META[tile.colorGroup].label
                  : tile.type === "station"
                  ? "🚂 İSTASYON TAPUSU"
                  : "⚡ KAMU İDARESİ TAPUSU"}
              </div>
              <div className="font-monopoly-title mt-1 text-xl font-black text-white drop-shadow-[1px_2px_0_#0f172a]">
                {tile.icon} {tile.name}
              </div>
            </div>
          )}

          {/* Güncel En Yüksek Teklif */}
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border-2 border-slate-900 bg-[#CDE6D0] p-3.5 shadow-[0_3px_0_#0f172a]">
            <div>
              <div className="text-[10px] font-extrabold uppercase text-slate-700">
                En Yüksek Teklif
              </div>
              <div className="font-monopoly-title mt-0.5 text-2xl font-black text-rose-700 tabular-nums">
                ₺{auction.currentBid.toLocaleString("tr-TR")}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-extrabold uppercase text-slate-700">
                Şu An Kim Önde?
              </div>
              {highestBidder ? (
                <div className="font-monopoly-title mt-1 inline-flex items-center gap-1.5 text-sm font-black text-slate-950">
                  <span>{highestBidder.tokenEmoji}</span>
                  <span className="truncate max-w-[130px]">
                    {highestBidder.playerDoc.name}
                  </span>
                </div>
              ) : (
                <div className="mt-1 text-xs font-extrabold text-slate-600">
                  Henüz kimse artırmadı!
                </div>
              )}
            </div>
          </div>

          {/* Katılımcı Oyuncu Durumları */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {players
              .filter((p) => !p.bankrupt)
              .map((p) => {
                const passed = auction.passedSlots.includes(p.slotIndex);
                const isTurn = p.slotIndex === auction.activeBidderSlot;
                return (
                  <div
                    key={p.slotIndex}
                    className={`font-monopoly-title flex items-center gap-1.5 rounded-xl border-2 border-slate-900 px-2.5 py-1 text-xs font-bold ${
                      passed
                        ? "bg-slate-200 text-slate-500 line-through opacity-50"
                        : isTurn
                        ? "bg-amber-300 text-slate-950 shadow-[0_3px_0_#0f172a]"
                        : "bg-white text-slate-800"
                    }`}
                  >
                    <span>{p.tokenEmoji}</span>
                    <span>{p.playerDoc.name}</span>
                    <span className="text-emerald-700 tabular-nums">
                      (₺{p.cash})
                    </span>
                  </div>
                );
              })}
          </div>

          {/* Teklif Sırası Gelen Oyuncu Kontrolleri */}
          {activeBidder && (
            <div className="mt-4 rounded-2xl border-2 border-slate-900 bg-amber-50 p-3.5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{activeBidder.tokenEmoji}</span>
                  <div>
                    <div className="font-monopoly-title text-sm font-black text-slate-950">
                      Söz Sırası: {activeBidder.playerDoc.name}
                    </div>
                    <div className="text-xs font-extrabold text-emerald-700">
                      Cebindeki Para: ₺
                      {activeBidder.cash.toLocaleString("tr-TR")}
                    </div>
                  </div>
                </div>
                {isBotBidder && (
                  <span className="font-monopoly-title rounded-full bg-sky-200 border-2 border-slate-900 px-3 py-1 text-xs font-black text-slate-950 animate-bounce">
                    🤖 Bot Hesap Yapıyor...
                  </span>
                )}
              </div>

              {!isBotBidder && (
                <div className="grid grid-cols-4 gap-2">
                  {[10, 50, 100].map((inc) => {
                    const nextAmount = auction.currentBid + inc;
                    const canAfford = bidderCash >= nextAmount;
                    return (
                      <button
                        key={inc}
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onRaiseBid(inc)}
                        className="font-monopoly-title flex min-h-[54px] flex-col items-center justify-center rounded-2xl border-2 border-slate-800 bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-200 disabled:text-slate-400 text-slate-950 font-black shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span className="flex items-center gap-0.5 text-xs sm:text-sm">
                          <TrendingUp className="h-3.5 w-3.5" /> +₺{inc}
                        </span>
                        <span className="text-[10px] font-bold">
                          (₺{nextAmount})
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={onPassAuction}
                    className="font-monopoly-title flex min-h-[54px] flex-col items-center justify-center rounded-2xl border-2 border-slate-800 bg-rose-400 hover:bg-rose-300 text-slate-950 font-black shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
                  >
                    <XCircle className="h-4 w-4 mb-0.5" />
                    <span className="text-xs">Pas Geç</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
