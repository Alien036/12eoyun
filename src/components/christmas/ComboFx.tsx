"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { PiGiftFill, PiSnowflakeFill, PiStarFourFill, PiLightningFill } from "react-icons/pi";

/** Kombo bu adımdan itibaren başlar (ilk 4 dalga kombo sayılmaz). */
export const COMBO_START = 5;

/** Efektlerin tamamı 30 adıma sığar: her 5 adımda seviye değişir.
 *  5-9 → 1, 10-14 → 2, 15-19 → 3, 20-24 → 4, 25-30 → 5 (en üst seviye) */
export const COMBO_MAX = 30;
export function comboTier(level: number): number {
  if (level < COMBO_START) return 0;
  return Math.min(5, Math.floor((level - COMBO_START) / 5) + 1);
}

const TIER_LABEL = ["", "Kombo", "Süper Kombo", "Mega Kombo", "Kar Fırtınası", "Efsane Kombo"];

function seeded(n: number) {
  let a = n * 9301 + 49297;
  return () => {
    a = (a * 9301 + 49297) % 233280;
    return a / 233280;
  };
}

interface ComboFxProps {
  level: number;
  xmas: boolean;
}

/**
 * Ekranın kenarlarında kombo seviyesine göre büyüyen yılbaşı efektleri.
 * Tüm parçacıklar CSS animasyonudur; seviye 0'da hiçbir şey çizilmez.
 */
export default function ComboFx({ level, xmas }: ComboFxProps) {
  const tier = comboTier(level);

  // Ekran sarsıntısı: oyun çerçevesine html özniteliği ile uygulanır
  useEffect(() => {
    const el = document.documentElement;
    if (tier > 0) el.dataset.comboTier = String(tier);
    else delete el.dataset.comboTier;
  }, [tier]);
  useEffect(() => () => void delete document.documentElement.dataset.comboTier, []);

  const edgeFlakes = useMemo(() => {
    const r = seeded(7);
    return Array.from({ length: 22 }, (_, i) => {
      const side = i % 4;
      const pos = r() * 100;
      return { side, pos, delay: r() * 1.4, dur: 1.1 + r() * 0.9, size: 10 + r() * 12 };
    });
  }, []);
  const storm = useMemo(() => {
    const r = seeded(13);
    return Array.from({ length: 46 }, () => ({ left: r() * 120 - 10, delay: r() * 1.2, dur: 0.7 + r() * 0.7, size: 6 + r() * 12 }));
  }, []);
  const baubles = useMemo(() => {
    const r = seeded(21);
    const colors = ["#e5484d", "#f5c542", "#3fa37a", "#6cb6ff", "#e5484d", "#f5c542", "#3fa37a"];
    return colors.map((c, i) => ({ left: 6 + i * 14.5 + r() * 3, len: 40 + r() * 70, color: c, delay: r() * 0.6 }));
  }, []);
  const gifts = useMemo(() => {
    const r = seeded(33);
    const colors = ["#e5484d", "#3fa37a", "#f5c542", "#6cb6ff"];
    return Array.from({ length: 14 }, (_, i) => ({ left: r() * 96, delay: r() * 1.6, dur: 1.4 + r() * 1, color: colors[i % 4], size: 18 + r() * 14, rot: r() * 360 }));
  }, []);

  const Flake = xmas ? PiSnowflakeFill : PiStarFourFill;

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {tier > 0 && (
        <motion.div
          key="combo-fx"
          className="cfx"
          data-tier={tier}
          data-xmas={xmas}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          aria-hidden
        >
          {/* 1+: kenar parıltısı ve yanıp sönen ışık zinciri */}
          <div className="cfx-vignette" />
          <div className="cfx-lights cfx-lights-top" />
          <div className="cfx-lights cfx-lights-bottom" />
          <div className="cfx-lights cfx-lights-left" />
          <div className="cfx-lights cfx-lights-right" />

          {/* 2+: kenarlardan içeri savrulan kar taneleri */}
          {tier >= 2 &&
            edgeFlakes.map((f, i) => (
              <span
                key={`e${i}`}
                className="cfx-edge"
                data-side={f.side}
                style={
                  {
                    "--p": `${f.pos}%`,
                    "--s": `${f.size}px`,
                    animationDelay: `${f.delay}s`,
                    animationDuration: `${f.dur}s`,
                  } as React.CSSProperties
                }
              >
                <Flake />
              </span>
            ))}

          {/* 3+: şeker kamışı çerçeve ve sallanan süs topları */}
          {tier >= 3 && (
            <>
              <div className="cfx-cane cfx-cane-top" />
              <div className="cfx-cane cfx-cane-bottom" />
              <div className="cfx-cane cfx-cane-left" />
              <div className="cfx-cane cfx-cane-right" />
              {xmas &&
                baubles.map((b, i) => (
                  <span
                    key={`b${i}`}
                    className="cfx-bauble"
                    style={{ left: `${b.left}%`, "--len": `${b.len}px`, "--bc": b.color, animationDelay: `${b.delay}s` } as React.CSSProperties}
                  >
                    <i />
                  </span>
                ))}
            </>
          )}

          {/* 4+: kar fırtınası ve renk flaşları */}
          {tier >= 4 && (
            <>
              <div className="cfx-flash" />
              {storm.map((f, i) => (
                <span
                  key={`s${i}`}
                  className="cfx-storm"
                  style={
                    {
                      left: `${f.left}%`,
                      "--s": `${f.size}px`,
                      animationDelay: `${f.delay}s`,
                      animationDuration: `${f.dur}s`,
                    } as React.CSSProperties
                  }
                >
                  <Flake />
                </span>
              ))}
            </>
          )}

          {/* 5: kızak geçişi ve yağan hediyeler */}
          {tier >= 5 && (
            <>
              {gifts.map((g, i) => (
                <span
                  key={`g${i}`}
                  className="cfx-gift"
                  style={
                    {
                      left: `${g.left}%`,
                      color: g.color,
                      "--s": `${g.size}px`,
                      "--r": `${g.rot}deg`,
                      animationDelay: `${g.delay}s`,
                      animationDuration: `${g.dur}s`,
                    } as React.CSSProperties
                  }
                >
                  {xmas ? <PiGiftFill /> : <PiLightningFill />}
                </span>
              ))}
              {xmas && (
                <svg className="cfx-sleigh" viewBox="0 0 260 70">
                  <g fill="#f5c542">
                    <path d="M150 38 h70 q14 0 18 -14 l4 -10 h8 l-6 18 q-6 22 -28 22 h-66 z" />
                    <path d="M146 58 h96 q10 0 12 -8" stroke="#f5c542" strokeWidth="4" fill="none" strokeLinecap="round" />
                    <circle cx="196" cy="24" r="10" fill="#e5484d" />
                    <circle cx="196" cy="12" r="6" fill="#f6c9a8" />
                    <path d="M188 9 q8 -12 18 -2 z" fill="#e5484d" />
                  </g>
                  <g fill="#c58b4f">
                    <path d="M70 36 q10 -10 26 -6 l14 -8 l2 6 l-10 8 q4 10 -4 16 l2 12 h-6 l-2 -10 h-14 l-4 10 h-6 l2 -12 q-8 -6 0 -16 z" />
                    <path d="M108 16 l6 -10 M112 20 l10 -6" stroke="#c58b4f" strokeWidth="2.5" />
                    <path d="M10 36 q10 -10 26 -6 l14 -8 l2 6 l-10 8 q4 10 -4 16 l2 12 h-6 l-2 -10 h-14 l-4 10 h-6 l2 -12 q-8 -6 0 -16 z" />
                  </g>
                  <circle cx="112" cy="24" r="3" fill="#ff3b3b" />
                  <path d="M60 40 L150 44" stroke="#f5c542" strokeWidth="1.5" opacity=".7" />
                </svg>
              )}
            </>
          )}

          {/* Orta: kombo yazısı (seviyeye göre stil değişir) */}
          <AnimatePresence mode="popLayout">
            <motion.div
              key={`txt-${level}`}
              className="cfx-text"
              initial={{ scale: 0.3, opacity: 0, rotate: -6 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 1.4, opacity: 0 }}
              transition={{ type: "spring", stiffness: 480, damping: 16 }}
            >
              <span className="cfx-label">{TIER_LABEL[tier]}</span>
              <span className="cfx-count">×{level}</span>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
