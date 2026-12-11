"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X, Users, Trophy, Sparkles, CheckCircle2 } from "lucide-react";
import { GAME_GUIDES } from "@/data/gameGuides";
import type { GameKey } from "@/lib/firestore";
import { sound } from "@/lib/sound";

interface HowToPlayModalProps {
  gameKey: GameKey | null;
  onClose: () => void;
}

export function HowToPlayModal({ gameKey, onClose }: HowToPlayModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!gameKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        sound.playClick();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [gameKey, onClose]);

  const guide = gameKey ? GAME_GUIDES[gameKey] : null;
  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {guide && (
        <motion.div
          key="how-to-play-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => {
            sound.playClick();
            onClose();
          }}
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/80 p-3 sm:p-4 backdrop-blur-sm select-none"
        >
          <motion.div
            key={guide.key}
            initial={{ scale: 0.92, y: 18, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.92, y: 12, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="font-monopoly-body relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-4 border-slate-900 bg-[#FFFDF7] text-slate-900 shadow-[0_14px_0_#0f172a,0_28px_60px_rgba(0,0,0,0.6)]"
          >
            {/* Üst Renkli Başlık Şeridi */}
            <div
              className={`bg-gradient-to-r ${guide.accentBg} flex shrink-0 items-center justify-between gap-2 border-b-4 border-slate-900 px-4 py-3.5 sm:px-6 sm:py-4 text-white`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-slate-900 bg-white/95 text-xl sm:text-2xl shadow-[0_3px_0_#0f172a]">
                  {guide.icon}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <h2 className="font-monopoly-title truncate text-lg sm:text-2xl font-bold tracking-tight drop-shadow-sm">
                      {guide.title}
                    </h2>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-slate-900 bg-white/90 px-2 py-0.5 text-[11px] font-extrabold text-slate-900">
                      <Users className="h-3 w-3" />
                      {guide.players}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs sm:text-sm font-semibold text-white/95 leading-snug">
                    {guide.summary}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onClose();
                }}
                aria-label="Kapat"
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-slate-900 bg-white text-slate-900 shadow-[0_3px_0_#0f172a] transition hover:bg-slate-100 active:translate-y-0.5 active:shadow-none"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Kaydırılabilir İçerik */}
            <div className="flex-1 overflow-y-auto space-y-4 p-4 sm:p-6">
              <div>
                <h3 className="font-monopoly-title mb-2.5 flex items-center gap-2 text-sm sm:text-base font-bold text-slate-800 uppercase tracking-wide">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  Nasıl Oynanır?
                </h3>
                <ol className="space-y-2">
                  {guide.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 rounded-2xl border-2 border-slate-900/15 bg-[#FBF6E9] px-3.5 py-2.5 text-sm sm:text-[15px] font-bold leading-snug text-slate-800"
                    >
                      <span className="font-monopoly-title mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-slate-900 bg-amber-300 text-xs font-black text-slate-900">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border-2 border-emerald-700/40 bg-emerald-50 px-4 py-3">
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-emerald-800">
                    <Trophy className="h-4 w-4 text-emerald-600" />
                    Kazanma Şartı
                  </div>
                  <p className="text-xs sm:text-sm font-bold leading-snug text-emerald-950">
                    {guide.winCondition}
                  </p>
                </div>

                <div className="rounded-2xl border-2 border-amber-600/40 bg-amber-50 px-4 py-3">
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-800">
                    <Sparkles className="h-4 w-4 text-amber-600" />
                    Usta İpucu
                  </div>
                  <p className="text-xs sm:text-sm font-bold leading-snug text-amber-950">
                    {guide.proTip}
                  </p>
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onClose();
                  }}
                  className="font-monopoly-title w-full cursor-pointer rounded-2xl border-2 border-slate-900 bg-emerald-400 px-6 py-3 sm:py-3.5 text-base sm:text-lg font-bold text-slate-950 shadow-[0_5px_0_#0f172a] transition hover:bg-emerald-300 active:translate-y-1 active:shadow-none"
                >
                  👍 Anladım, Oyuna Dön!
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
