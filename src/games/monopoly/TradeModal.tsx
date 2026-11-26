"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeftRight, Check, X, Plus, Minus } from "lucide-react";
import { MONOPOLY_BOARD_TILES } from "@/data/monopolyBoard";
import { getPlayerOwnedTileIndices } from "@/lib/monopolyEngine";
import type {
  MonopolyPlayerState,
  MonopolyTradeOffer,
  PropertyOwnership,
} from "@/types/monopoly";

interface TradeModalProps {
  isOpen: boolean;
  activePlayer: MonopolyPlayerState;
  players: MonopolyPlayerState[];
  ownerships: Record<number, PropertyOwnership>;
  onClose: () => void;
  onExecuteTrade: (offer: MonopolyTradeOffer) => void;
}

export default function TradeModal({
  isOpen,
  activePlayer,
  players,
  ownerships,
  onClose,
  onExecuteTrade,
}: TradeModalProps) {
  const opponents = players.filter(
    (p) => !p.bankrupt && p.slotIndex !== activePlayer.slotIndex
  );

  const [targetSlot, setTargetSlot] = useState<number>(
    opponents[0]?.slotIndex ?? 1
  );
  const [offeredTiles, setOfferedTiles] = useState<number[]>([]);
  const [requestedTiles, setRequestedTiles] = useState<number[]>([]);
  const [offeredCash, setOfferedCash] = useState<number>(0);
  const [requestedCash, setRequestedCash] = useState<number>(0);
  const [step, setStep] = useState<"compose" | "confirm">("compose");

  if (!isOpen) return null;

  const targetPlayer =
    opponents.find((p) => p.slotIndex === targetSlot) ?? opponents[0];
  if (!targetPlayer) return null;

  const myTiles = getPlayerOwnedTileIndices(
    ownerships,
    activePlayer.slotIndex
  ).filter((idx) => (ownerships[idx]?.houses ?? 0) === 0);

  const theirTiles = getPlayerOwnedTileIndices(
    ownerships,
    targetPlayer.slotIndex
  ).filter((idx) => (ownerships[idx]?.houses ?? 0) === 0);

  const toggleMyTile = (idx: number) => {
    setOfferedTiles((prev) =>
      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
    );
  };

  const toggleTheirTile = (idx: number) => {
    setRequestedTiles((prev) =>
      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
    );
  };

  const isOfferValid =
    offeredTiles.length > 0 ||
    requestedTiles.length > 0 ||
    offeredCash > 0 ||
    requestedCash > 0;

  const currentOffer: MonopolyTradeOffer = {
    fromSlot: activePlayer.slotIndex,
    toSlot: targetPlayer.slotIndex,
    offeredTileIndices: offeredTiles,
    requestedTileIndices: requestedTiles,
    offeredCash,
    requestedCash,
    status: step === "confirm" ? "awaiting_response" : "editing",
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="font-monopoly-body fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-4 select-none"
      >
        <motion.div
          initial={{ scale: 0.92, opacity: 0, y: 16 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.92, opacity: 0, y: 16 }}
          className="relative flex flex-col w-full max-w-2xl max-h-[92vh] overflow-hidden rounded-3xl border-4 border-slate-900 bg-[#FFFDF7] p-4 sm:p-5 shadow-[0_10px_0_#0f172a] text-slate-900"
        >
          {/* Üst Başlık */}
          <div className="flex items-center justify-between border-b-2 border-slate-900/15 pb-3">
            <div className="font-monopoly-title inline-flex items-center gap-2 rounded-full border-2 border-slate-900 bg-fuchsia-300 px-3.5 py-1 text-xs font-black uppercase text-slate-950 shadow-[0_2px_0_#0f172a]">
              <ArrowLeftRight className="h-4 w-4" /> 🤝 Komşuyla Tapu Pazarlığı
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-900 bg-rose-300 hover:bg-rose-400 text-slate-950 shadow-[0_2px_0_#0f172a] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {step === "compose" ? (
            <div className="mt-3 flex-1 overflow-y-auto space-y-3 pr-1">
              {/* Karşı Oyuncu Seçici */}
              <div>
                <div className="font-monopoly-title text-xs font-black text-slate-700 mb-1.5">
                  Kiminle Pazarlık Yapacaksın?
                </div>
                <div className="flex flex-wrap gap-2">
                  {opponents.map((opp) => {
                    const selected = opp.slotIndex === targetPlayer.slotIndex;
                    return (
                      <button
                        key={opp.slotIndex}
                        type="button"
                        onClick={() => {
                          setTargetSlot(opp.slotIndex);
                          setRequestedTiles([]);
                          setRequestedCash(0);
                        }}
                        className={`font-monopoly-title flex items-center gap-2 rounded-2xl border-2 border-slate-900 px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                          selected
                            ? "bg-amber-300 text-slate-950 shadow-[0_3px_0_#0f172a]"
                            : "bg-white text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <span>{opp.tokenEmoji}</span>
                        <span>{opp.playerDoc.name}</span>
                        <span className="text-emerald-700">(₺{opp.cash})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* İki Sütunlu Karşılıklı Teklif Alanı */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* SOL: Aktif Oyuncunun Verecekleri */}
                <div className="rounded-2xl border-2 border-slate-900 bg-[#CDE6D0]/55 p-3 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-900/20 pb-1.5">
                    <span className="font-monopoly-title text-xs font-black text-slate-950">
                      {activePlayer.tokenEmoji} Sen Veriyorsun:
                    </span>
                    <span className="text-[11px] font-extrabold text-emerald-800">
                      Cebin: ₺{activePlayer.cash}
                    </span>
                  </div>

                  {/* Nakit Teklifi */}
                  <div className="flex items-center justify-between rounded-xl border-2 border-slate-900 bg-white p-2">
                    <span className="text-xs font-extrabold text-slate-800">
                      Nakit:{" "}
                      <strong className="text-emerald-700">
                        ₺{offeredCash}
                      </strong>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setOfferedCash((c) => Math.max(0, c - 50))
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-900 bg-slate-200 hover:bg-slate-300 text-slate-950 cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setOfferedCash((c) =>
                            Math.min(activePlayer.cash, c + 50)
                          )
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-900 bg-emerald-300 hover:bg-emerald-400 text-slate-950 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Mülk Seçimi */}
                  <div className="text-[11px] font-extrabold text-slate-700">
                    Vereceğin Tapular (Dokun Seç):
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                    {myTiles.length === 0 ? (
                      <span className="text-xs text-slate-500 italic">
                        Verecek boş tapun yok.
                      </span>
                    ) : (
                      myTiles.map((tIdx) => {
                        const t = MONOPOLY_BOARD_TILES[tIdx];
                        const picked = offeredTiles.includes(tIdx);
                        return (
                          <button
                            key={tIdx}
                            type="button"
                            onClick={() => toggleMyTile(tIdx)}
                            className={`font-monopoly-title flex items-center gap-1.5 rounded-xl border-2 border-slate-900 px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                              picked
                                ? "bg-emerald-300 text-slate-950 shadow-[0_2px_0_#0f172a]"
                                : "bg-white text-slate-800"
                            }`}
                          >
                            <span
                              className="h-3 w-3 rounded-full border border-slate-900"
                              style={{
                                backgroundColor: t.colorHex ?? "#94a3b8",
                              }}
                            />
                            <span>{t.shortName}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* SAĞ: Karşı Oyuncudan İstenenler */}
                <div className="rounded-2xl border-2 border-slate-900 bg-amber-100/75 p-3 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-900/20 pb-1.5">
                    <span className="font-monopoly-title text-xs font-black text-slate-950">
                      {targetPlayer.tokenEmoji} {targetPlayer.playerDoc.name}{" "}
                      Veriyor:
                    </span>
                    <span className="text-[11px] font-extrabold text-emerald-800">
                      Cebi: ₺{targetPlayer.cash}
                    </span>
                  </div>

                  {/* İstenen Nakit */}
                  <div className="flex items-center justify-between rounded-xl border-2 border-slate-900 bg-white p-2">
                    <span className="text-xs font-extrabold text-slate-800">
                      Nakit:{" "}
                      <strong className="text-rose-700">
                        ₺{requestedCash}
                      </strong>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setRequestedCash((c) => Math.max(0, c - 50))
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-900 bg-slate-200 hover:bg-slate-300 text-slate-950 cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRequestedCash((c) =>
                            Math.min(targetPlayer.cash, c + 50)
                          )
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-900 bg-amber-300 hover:bg-amber-400 text-slate-950 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Karşı Mülk Seçimi */}
                  <div className="text-[11px] font-extrabold text-slate-700">
                    İstediğin Tapular (Dokun Seç):
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                    {theirTiles.length === 0 ? (
                      <span className="text-xs text-slate-500 italic">
                        Komşunun verecek tapusu yok.
                      </span>
                    ) : (
                      theirTiles.map((tIdx) => {
                        const t = MONOPOLY_BOARD_TILES[tIdx];
                        const picked = requestedTiles.includes(tIdx);
                        return (
                          <button
                            key={tIdx}
                            type="button"
                            onClick={() => toggleTheirTile(tIdx)}
                            className={`font-monopoly-title flex items-center gap-1.5 rounded-xl border-2 border-slate-900 px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                              picked
                                ? "bg-amber-300 text-slate-950 shadow-[0_2px_0_#0f172a]"
                                : "bg-white text-slate-800"
                            }`}
                          >
                            <span
                              className="h-3 w-3 rounded-full border border-slate-900"
                              style={{
                                backgroundColor: t.colorHex ?? "#94a3b8",
                              }}
                            />
                            <span>{t.shortName}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={!isOfferValid}
                onClick={() => {
                  if (targetPlayer.isBot) {
                    onExecuteTrade(currentOffer);
                  } else {
                    setStep("confirm");
                  }
                }}
                className="font-monopoly-title w-full min-h-[54px] flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-800 bg-amber-300 hover:bg-amber-200 disabled:opacity-40 text-sm sm:text-base font-black text-slate-950 shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
              >
                <ArrowLeftRight className="h-5 w-5" />
                <span>
                  {targetPlayer.isBot
                    ? `🤖 ${targetPlayer.playerDoc.name} Botuna Teklif Et!`
                    : `🤝 ${targetPlayer.playerDoc.name} Arkadaşına Sor!`}
                </span>
              </button>
            </div>
          ) : (
            /* KARŞI OYUNCU DOKUNMATİK ONAY EKRANI */
            <div className="mt-4 space-y-4 text-center">
              <div className="rounded-2xl border-2 border-slate-900 bg-amber-100 p-4">
                <div className="font-monopoly-title text-sm font-black uppercase text-slate-950">
                  🤝 {targetPlayer.tokenEmoji} {targetPlayer.playerDoc.name}, Ne
                  Diyorsun?
                </div>
                <p className="mt-1 text-xs font-bold text-slate-700">
                  <strong>{activePlayer.playerDoc.name}</strong> seninle el
                  sıkışmak istiyor:
                </p>

                <div className="mt-3 grid grid-cols-2 gap-3 text-left">
                  <div className="rounded-xl bg-white p-3 border-2 border-slate-900">
                    <div className="font-monopoly-title text-xs font-black text-emerald-700 mb-1">
                      🎁 Sana Gelecekler:
                    </div>
                    <div className="text-xs font-extrabold text-slate-900">
                      • Nakit: ₺{offeredCash}
                    </div>
                    {offeredTiles.map((idx) => (
                      <div
                        key={idx}
                        className="text-xs font-bold text-slate-800"
                      >
                        • {MONOPOLY_BOARD_TILES[idx]?.name}
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl bg-white p-3 border-2 border-slate-900">
                    <div className="font-monopoly-title text-xs font-black text-rose-700 mb-1">
                      📤 Senden Gidecekler:
                    </div>
                    <div className="text-xs font-extrabold text-slate-900">
                      • Nakit: ₺{requestedCash}
                    </div>
                    {requestedTiles.map((idx) => (
                      <div
                        key={idx}
                        className="text-xs font-bold text-slate-800"
                      >
                        • {MONOPOLY_BOARD_TILES[idx]?.name}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onExecuteTrade(currentOffer)}
                  className="font-monopoly-title flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-800 bg-emerald-400 hover:bg-emerald-300 text-sm font-black text-slate-950 shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
                >
                  <Check className="h-5 w-5" /> 🤝 El Sıkış (Kabul)
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="font-monopoly-title flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-800 bg-rose-400 hover:bg-rose-300 text-sm font-black text-slate-950 shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
                >
                  <X className="h-5 w-5" /> 🙅 Yok Canım (Reddet)
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
