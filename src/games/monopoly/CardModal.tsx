"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { MonopolyDeckCard, MonopolyPlayerState } from "@/types/monopoly";

interface CardModalProps {
  card: MonopolyDeckCard | null;
  activePlayer: MonopolyPlayerState;
  onApplyCard: () => void;
}

export default function CardModal({
  card,
  activePlayer,
  onApplyCard,
}: CardModalProps) {
  if (!card) return null;

  const isChance = card.deck === "chance";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="font-monopoly-body fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4 select-none"
      >
        <motion.div
          initial={{ rotateY: 90, scale: 0.85, opacity: 0 }}
          animate={{ rotateY: 0, scale: 1, opacity: 1 }}
          exit={{ scale: 0.85, opacity: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 24 }}
          className={`w-full max-w-md rounded-3xl border-4 border-slate-900 p-6 text-center shadow-[0_10px_0_#0f172a] ${
            isChance ? "bg-orange-200" : "bg-sky-200"
          }`}
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-3 border-slate-900 bg-white text-4xl shadow-[0_4px_0_#0f172a]">
            {isChance ? "❓" : "📦"}
          </div>

          <div className="font-monopoly-title mt-3 inline-block rounded-full border-2 border-slate-900 bg-white px-3.5 py-0.5 text-xs font-black uppercase tracking-wider text-slate-950">
            {isChance ? "🎲 ŞANS KARTI ÇEKTİN!" : "📦 KAMU FONU KARTI ÇEKTİN!"}
          </div>

          <div className="mt-3 rounded-2xl border-2 border-slate-900 bg-[#FFFDF7] p-4 shadow-inner">
            <h3 className="font-monopoly-title text-xl font-black text-slate-950">
              {card.title}
            </h3>
            <p className="mt-1.5 text-sm font-bold leading-relaxed text-slate-700">
              {card.description}
            </p>
          </div>

          <div className="mt-3 text-xs font-extrabold text-slate-800">
            Kartı Çeken:{" "}
            <strong className="font-monopoly-title text-slate-950">
              {activePlayer.tokenEmoji} {activePlayer.playerDoc.name}
            </strong>
          </div>

          {!activePlayer.isBot ? (
            <button
              type="button"
              onClick={onApplyCard}
              className="font-monopoly-title mt-4 w-full min-h-[52px] flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-800 bg-amber-300 hover:bg-amber-200 text-base font-black text-slate-950 shadow-[0_4px_0_#1e293b] active:translate-y-1 active:shadow-none transition cursor-pointer"
            >
              <span>✨ Tamamdır, Devam Et!</span>
            </button>
          ) : (
            <div className="font-monopoly-title mt-4 rounded-2xl border-2 border-slate-900 bg-white/80 py-2.5 text-xs font-black text-slate-900">
              🤖 {activePlayer.playerDoc.name} kartı okuyor...
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
