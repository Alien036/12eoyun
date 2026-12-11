"use client";

import React, { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { PlayerDoc } from "@/lib/firestore";
import PlayerAvatar from "./PlayerAvatar";

interface GameLaunchTransitionProps {
  title: string;
  category: string;
  coverUrl?: string;
  players: PlayerDoc[];
  /** Ekran tamamen kapandığında çağrılır: oyun bu anda arkada yüklenir. */
  onCovered: () => void;
  /** Animasyon bittiğinde çağrılır: katman kaldırılır. */
  onDone: () => void;
  fast?: boolean;
}

const EASE_IN: [number, number, number, number] = [0.7, 0, 0.84, 0];
const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

/**
 * Oyuna geçiş animasyonu.
 * 1) İki çapraz panel ekranı kapatır  2) Oyun kapağı, adı, oyuncular ve yükleme çubuğu görünür
 * 3) Paneller açılarak oyunu ortaya çıkarır.
 */
export default function GameLaunchTransition({
  title,
  category,
  coverUrl,
  players,
  onCovered,
  onDone,
  fast = false,
}: GameLaunchTransitionProps) {
  const t = fast ? 0.55 : 1;
  const coverAt = 0.55 * t; // paneller kapanınca
  const openAt = 1.75 * t; // açılmaya başlar
  const total = 2.35 * t;

  const coveredRef = useRef(onCovered);
  const doneRef = useRef(onDone);
  coveredRef.current = onCovered;
  doneRef.current = onDone;

  useEffect(() => {
    const a = window.setTimeout(() => coveredRef.current(), coverAt * 1000);
    const b = window.setTimeout(() => doneRef.current(), total * 1000);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [coverAt, total]);

  const letters = Array.from(title);

  return (
    <div className="fixed inset-0 z-[200] overflow-hidden pointer-events-auto" aria-live="polite">
      {/* Üst-sol panel */}
      <motion.div
        className="launch-panel absolute -inset-[20%]"
        style={{ clipPath: "polygon(0 0, 100% 0, 0 100%)" }}
        initial={{ x: "-70%", y: "-70%" }}
        animate={{ x: ["-70%", "0%", "0%", "-70%"], y: ["-70%", "0%", "0%", "-70%"] }}
        transition={{ duration: total, times: [0, coverAt / total, openAt / total, 1], ease: [EASE_OUT, "linear", EASE_IN] }}
      />
      {/* Alt-sağ panel */}
      <motion.div
        className="launch-panel launch-panel-b absolute -inset-[20%]"
        style={{ clipPath: "polygon(100% 0, 100% 100%, 0 100%)" }}
        initial={{ x: "70%", y: "70%" }}
        animate={{ x: ["70%", "0%", "0%", "70%"], y: ["70%", "0%", "0%", "70%"] }}
        transition={{ duration: total, times: [0, coverAt / total, openAt / total, 1], ease: [EASE_OUT, "linear", EASE_IN] }}
      />
      {/* Panellerin birleştiği çaprazda parlayan ışık çizgisi */}
      <motion.div
        className="launch-seam absolute left-1/2 top-1/2 h-[2px] w-[180vmax] -translate-x-1/2 -translate-y-1/2 -rotate-45"
        initial={{ scaleX: 0, opacity: 0 }}
        animate={{ scaleX: [0, 1, 1, 0], opacity: [0, 1, 0.35, 0] }}
        transition={{ duration: total, times: [0, coverAt / total, openAt / total, 1], ease: "easeInOut" }}
      />

      {/* İçerik */}
      <motion.div
        className="absolute inset-0 flex items-center justify-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0, 1, 1, 0] }}
        transition={{
          duration: total,
          times: [0, (coverAt * 0.7) / total, (coverAt + 0.12 * t) / total, (openAt - 0.05) / total, (openAt + 0.2 * t) / total],
        }}
      >
        <div className="relative flex w-full max-w-xl flex-col items-center px-6 text-center">
          {coverUrl && (
            <motion.div
              className="launch-cover relative mb-7 aspect-video w-56 overflow-hidden rounded-xl sm:w-72"
              initial={{ scale: 0.85, rotateX: 18, y: 16 }}
              animate={{ scale: 1, rotateX: 0, y: 0 }}
              transition={{ delay: coverAt, duration: 0.7 * t, ease: EASE_OUT }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={coverUrl} alt="" className="h-full w-full object-cover" />
              <motion.span
                className="launch-cover-sheen"
                initial={{ x: "-120%" }}
                animate={{ x: "220%" }}
                transition={{ delay: coverAt + 0.25 * t, duration: 0.9 * t, ease: "easeInOut" }}
              />
            </motion.div>
          )}

          <motion.p
            className="launch-eyebrow"
            initial={{ opacity: 0, letterSpacing: "0.5em" }}
            animate={{ opacity: 1, letterSpacing: "0.22em" }}
            transition={{ delay: coverAt, duration: 0.6 * t, ease: EASE_OUT }}
          >
            {category}
          </motion.p>

          <h2 className="launch-title mt-3" aria-label={title}>
            {letters.map((ch, i) => (
              <motion.span
                key={i}
                aria-hidden
                className="inline-block"
                initial={{ y: "110%", opacity: 0 }}
                animate={{ y: "0%", opacity: 1 }}
                transition={{ delay: coverAt + 0.05 * t + i * 0.022 * t, duration: 0.5 * t, ease: EASE_OUT }}
              >
                {ch === " " ? " " : ch}
              </motion.span>
            ))}
          </h2>

          {players.length > 0 && (
            <div className="mt-6 flex items-center justify-center gap-2.5">
              {players.slice(0, 4).map((p, i) => (
                <React.Fragment key={`${p.id}-${i}`}>
                  {i > 0 && (
                    <motion.span
                      className="launch-vs"
                      initial={{ opacity: 0, scale: 0.4 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: coverAt + 0.3 * t + i * 0.08 * t, duration: 0.35 * t }}
                    >
                      {players.length === 2 ? "VS" : "·"}
                    </motion.span>
                  )}
                  <motion.div
                    className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: coverAt + 0.25 * t + i * 0.08 * t, duration: 0.45 * t, ease: EASE_OUT }}
                  >
                    <PlayerAvatar avatarUrl={p.avatarUrl} avatar={p.avatar} name={p.name} className="h-7 w-7 rounded-full text-sm" />
                    <span className="max-w-[110px] truncate text-sm font-medium text-white">{p.name}</span>
                  </motion.div>
                </React.Fragment>
              ))}
            </div>
          )}

          <div className="launch-bar mt-8 h-[3px] w-48 overflow-hidden rounded-full sm:w-64">
            <motion.div
              className="launch-bar-fill h-full w-full origin-left"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: coverAt, duration: openAt - coverAt - 0.05, ease: [0.4, 0, 0.2, 1] }}
            />
          </div>
        </div>
      </motion.div>
    </div>
  );
}
