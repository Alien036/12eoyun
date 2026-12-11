"use client";

import React from "react";
import { useChristmasTheme } from "@/lib/christmasTheme";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Seed'li rastgele sayı üreteci (mulberry32): aynı seed hep aynı diziyi verir. */
function prng(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type CapStyle = "fluffy" | "drift" | "icicles" | "stalactite" | "lumpy";
const CAP_STYLES: CapStyle[] = ["fluffy", "drift", "icicles", "stalactite", "lumpy"];
const W = 300;

/** Sağdan sola, verilen derinlik fonksiyonuyla yumuşak tümsekli alt kenar çizer. */
function bumpyEdge(r: () => number, x0: number, x1: number, depth: (x: number) => number, minW = 14, maxW = 46) {
  let d = "";
  let x = x1;
  while (x > x0) {
    const w = minW + r() * (maxW - minW);
    const nx = Math.max(x0, x - w);
    const mx = (x + nx) / 2;
    const bulge = 2 + r() * 5;
    d += ` Q${mx.toFixed(1)} ${(depth(mx) + bulge).toFixed(1)} ${nx.toFixed(1)} ${depth(nx).toFixed(1)}`;
    x = nx;
  }
  return d;
}

/** Sivri uçlu buz sarkıtı: düz kenarlar, keskin uç (yumuşak/yuvarlak değil). */
function spike(x: number, top: number, w: number, len: number, lean: number) {
  const tipX = x + lean;
  return `M${(x - w).toFixed(1)} ${(top - 2).toFixed(1)} L${tipX.toFixed(1)} ${(top + len).toFixed(1)} L${(x + w).toFixed(1)} ${(top - 2).toFixed(1)} Z`;
}

function buildCap(seed: string) {
  const r = prng(hash(seed));
  const style = CAP_STYLES[Math.floor(r() * CAP_STYLES.length)];
  const paths: { d: string; fill: "snow" | "ice" }[] = [];

  // Her stil, kartın TÜM genişliğini kaplayan kesintisiz bir kar örtüsüyle başlar (boşluk yok).
  const ph = r() * Math.PI * 2;
  const freq = 22 + r() * 30;
  let depth: (x: number) => number;
  let height = 34;

  if (style === "fluffy") {
    const base = 9 + r() * 6;
    const wave = 2 + r() * 4;
    depth = (x) => base + Math.sin(x / freq + ph) * wave;
  } else if (style === "drift") {
    const left = r() < 0.5;
    const max = 17 + r() * 10;
    const min = 6 + r() * 2;
    depth = (x) => {
      const t = left ? 1 - x / W : x / W;
      return min + (max - min) * Math.pow(t, 1.5) + Math.sin(x / freq + ph) * 1.5;
    };
    height = 40;
  } else if (style === "lumpy") {
    const base = 7 + r() * 3;
    const lumps = Array.from({ length: 2 + Math.floor(r() * 3) }, () => ({ c: r() * W, w: 30 + r() * 55, h: 6 + r() * 10 }));
    depth = (x) =>
      base + lumps.reduce((acc, l) => acc + Math.max(0, Math.cos(Math.min(Math.PI / 2, (Math.abs(x - l.c) / l.w) * (Math.PI / 2)))) * l.h, 0);
    height = 38;
  } else {
    const base = 6 + r() * 4;
    depth = (x) => base + Math.sin(x / freq + ph) * 1.8;
    height = 44;
  }
  paths.push({ d: `M0 0 H${W} L${W} ${depth(W).toFixed(1)}` + bumpyEdge(r, 0, W, depth, 16, 40) + " Z", fill: "snow" });

  if (style === "icicles" || style === "stalactite") {
    const thick = style === "stalactite";
    const n = thick ? 4 + Math.floor(r() * 4) : 7 + Math.floor(r() * 8);
    for (let i = 0; i < n; i++) {
      const x = 8 + ((i + 0.2 + r() * 0.6) / n) * (W - 16);
      const top = depth(x);
      const w = thick ? 5 + r() * 5 : 1.8 + r() * 2.6;
      const len = thick ? 12 + r() * 22 : 6 + r() * 20;
      paths.push({ d: spike(x, top, w, len, (r() - 0.5) * 2), fill: "ice" });
    }
  } else if (r() < 0.6) {
    // Diğer stillerde de ara ara birkaç küçük sivri sarkıt
    const n = 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const x = 15 + r() * (W - 30);
      paths.push({ d: spike(x, depth(x), 2 + r() * 2.5, 6 + r() * 12, (r() - 0.5) * 1.5), fill: "ice" });
    }
  }

  const sparkles = Array.from({ length: 1 + Math.floor(r() * 2) }, () => ({
    left: 6 + r() * 88,
    top: 2 + r() * 6,
    size: 3 + r() * 2,
    delay: r() * 4,
    dur: 2.2 + r() * 2.4,
  }));
  return { style, paths, height, sparkles };
}

/** Kartın üst kenarında biriken kar: her kartta farklı stil (kabarık, yığıntı, buz saçağı, öbek, damla). */
export function SnowCap({ seed }: { seed: string }) {
  const { christmasEnabled } = useChristmasTheme();
  if (!christmasEnabled) return null;
  const cap = buildCap(seed);
  const id = `sc-${hash(seed)}`;
  return (
    <div aria-hidden className="wd-capwrap" data-style={cap.style} style={{ height: cap.height }}>
      <svg className="wd-cap" viewBox={`0 0 ${W} ${cap.height}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id={`${id}-s`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#d4e6f7" />
          </linearGradient>
          <linearGradient id={`${id}-i`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="1" stopColor="#b5e0ff" stopOpacity="0.85" />
          </linearGradient>
        </defs>
        {cap.paths.map((pt, i) => (
          <path key={i} d={pt.d} fill={`url(#${id}-${pt.fill === "ice" ? "i" : "s"})`} />
        ))}
      </svg>
      {cap.sparkles.map((sp, i) => (
        <span
          key={i}
          className="wd-sparkle"
          style={{
            left: `${sp.left}%`,
            top: sp.top,
            width: sp.size,
            height: sp.size,
            animationDelay: `${sp.delay}s`,
            animationDuration: `${sp.dur}s`,
          }}
        />
      ))}
    </div>
  );
}

const SPRITES = ["santa", "gingerbread", "snowman", "cane", "tree", "gift", "bell"] as const;
type Sprite = (typeof SPRITES)[number];

function SpriteArt({ kind }: { kind: Sprite }) {
  switch (kind) {
    case "santa":
      return (
        <svg viewBox="0 0 48 56" width="100%" height="100%">
          <path d="M9 56 Q9 34 24 32 Q39 34 39 56 Z" fill="#d93a43" />
          <rect x="9" y="46" width="30" height="5" fill="#22262f" />
          <rect x="21" y="45.5" width="6" height="6" rx="1" fill="#ffd34d" />
          <path d="M24 33 V56" stroke="#fff" strokeWidth="3" opacity=".9" />
          <g className="wd-wave">
            <path d="M36 38 Q44 32 43 22" stroke="#d93a43" strokeWidth="6" strokeLinecap="round" fill="none" />
            <circle cx="43" cy="20" r="3.6" fill="#fff" />
          </g>
          <path d="M12 38 Q6 44 9 50" stroke="#d93a43" strokeWidth="6" strokeLinecap="round" fill="none" />
          <circle cx="24" cy="22" r="9" fill="#f6c9a8" />
          <path d="M14 22 Q14 38 24 39 Q34 38 34 22 Q30 27 24 27 Q18 27 14 22 Z" fill="#fff" />
          <path d="M19 26.5 Q24 24 29 26.5" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" />
          <circle cx="20.5" cy="20" r="1.1" fill="#2b2b2b" />
          <circle cx="27.5" cy="20" r="1.1" fill="#2b2b2b" />
          <circle cx="24" cy="23" r="1.8" fill="#e98f7f" />
          <g className="wd-hat-tip">
            <path d="M13 15 Q16 2 30 4 Q36 6 38 14 Z" fill="#d93a43" />
            <circle cx="38" cy="14" r="3.4" fill="#fff" />
          </g>
          <rect x="12" y="13" width="24" height="5" rx="2.5" fill="#fff" />
        </svg>
      );
    case "gingerbread":
      return (
        <svg viewBox="0 0 48 56" width="100%" height="100%">
          <g fill="#b8773a" stroke="#8f5624" strokeWidth="1.5" strokeLinejoin="round">
            <circle cx="24" cy="11" r="8.5" />
            <path d="M16 22 H32 L44 25 Q47 31 42 32 L33 30 V38 L38 52 Q35 55 31 52 L24 43 L17 52 Q13 55 10 52 L15 38 V30 L6 32 Q1 31 4 25 Z" />
          </g>
          <circle cx="21" cy="10" r="1.2" fill="#fff" />
          <circle cx="27" cy="10" r="1.2" fill="#fff" />
          <path d="M20 14.5 Q24 18 28 14.5" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <circle cx="24" cy="26" r="1.8" fill="#e5484d" />
          <circle cx="24" cy="32" r="1.8" fill="#3fa37a" />
          <circle cx="24" cy="38" r="1.8" fill="#e5484d" />
          <path d="M5 28 l3 -2 l3 2 M37 28 l3 -2 l3 2" stroke="#fff" strokeWidth="1.3" fill="none" />
        </svg>
      );
    case "snowman":
      return (
        <svg viewBox="0 0 48 56" width="100%" height="100%">
          <circle cx="24" cy="44" r="11" fill="#fff" stroke="#c5d8ea" strokeWidth="1.2" />
          <circle cx="24" cy="26" r="8.5" fill="#fff" stroke="#c5d8ea" strokeWidth="1.2" />
          <circle cx="24" cy="11" r="6.5" fill="#fff" stroke="#c5d8ea" strokeWidth="1.2" />
          <rect x="17" y="2" width="14" height="3" rx="1" fill="#22262f" />
          <rect x="19.5" y="-4" width="9" height="8" rx="1.2" fill="#22262f" />
          <rect x="19.5" y="1" width="9" height="1.8" fill="#e5484d" />
          <circle cx="21.8" cy="10" r="0.9" fill="#222" />
          <circle cx="26.2" cy="10" r="0.9" fill="#222" />
          <path d="M24 12 L31 13.5 L24 14.5 Z" fill="#f08a24" />
          <path d="M17.5 18.5 Q24 22 30.5 18.5 L31 22 Q24 25 17 22 Z" fill="#e5484d" />
          <path d="M30 20 L33 29 L29.5 28.5 Z" fill="#e5484d" />
          <circle cx="24" cy="32" r="1.2" fill="#222" />
          <circle cx="24" cy="40" r="1.2" fill="#222" />
          <circle cx="24" cy="47" r="1.2" fill="#222" />
          <path d="M16 27 L5 20 M5 20 L4 16 M5 20 L9 18 M32 27 L43 20 M43 20 L44 16 M43 20 L39 18" stroke="#7a4a22" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "cane":
      return (
        <svg viewBox="0 0 48 56" width="100%" height="100%">
          <path d="M16 54 V20 Q16 6 28 6 Q40 6 40 18" stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M16 54 V20 Q16 6 28 6 Q40 6 40 18" stroke="#e5484d" strokeWidth="7" strokeLinecap="round" fill="none" strokeDasharray="5 6" />
          <path d="M34 7 q6 2 6 8" stroke="#3fa37a" strokeWidth="2" fill="none" />
        </svg>
      );
    case "tree":
      return (
        <svg viewBox="0 0 48 56" width="100%" height="100%">
          <rect x="21" y="46" width="6" height="8" fill="#7a4a22" />
          <path d="M24 12 L36 30 H12 Z" fill="#2f8f5f" />
          <path d="M24 22 L40 42 H8 Z" fill="#37a56e" />
          <path d="M24 32 L44 50 H4 Z" fill="#2f8f5f" />
          <path d="M12 30 h24 M8 42 h32" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".85" />
          <path d="M24 2 l2.4 5 5.4.6 -4 3.8 1.1 5.4 -4.9 -2.7 -4.9 2.7 1.1 -5.4 -4 -3.8 5.4 -.6 z" fill="#ffd34d" />
          <circle cx="19" cy="36" r="2.2" fill="#e5484d" />
          <circle cx="30" cy="44" r="2.2" fill="#ffd34d" />
          <circle cx="26" cy="27" r="2" fill="#6cb6ff" />
        </svg>
      );
    case "gift":
      return (
        <svg viewBox="0 0 48 56" width="100%" height="100%">
          <rect x="6" y="26" width="36" height="26" rx="2" fill="#e5484d" />
          <rect x="4" y="19" width="40" height="9" rx="2" fill="#ef5f64" />
          <rect x="21" y="19" width="6" height="33" fill="#ffd34d" />
          <path d="M24 19 C14 6 6 14 24 19 C42 14 34 6 24 19 Z" fill="#ffd34d" stroke="#e0a82a" strokeWidth="1" />
          <path d="M6 26 h36" stroke="#fff" strokeWidth="2" opacity=".6" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 56" width="100%" height="100%">
          <path d="M24 6 Q10 8 10 26 L6 40 H42 L38 26 Q38 8 24 6 Z" fill="#ffd34d" stroke="#e0a82a" strokeWidth="1.5" />
          <circle cx="24" cy="46" r="4" fill="#e0a82a" />
          <path d="M18 8 q6 -8 12 0" stroke="#3fa37a" strokeWidth="3" fill="none" />
          <circle cx="24" cy="4" r="2.4" fill="#e5484d" />
        </svg>
      );
  }
}

/**
 * Kartın içinde rastgele aralıklarla "kafa çıkaran" kış karakteri.
 * Karakter, konum ve zamanlama kartın seed'inden gelir.
 */
export function WinterSprite({
  seed,
  className = "",
  size = 46,
  index,
}: {
  seed: string;
  /** Verilirse karakter sırayla dağıtılır: yan yana kartlar hep farklı karakter alır. */
  index?: number;
  className?: string;
  size?: number;
}) {
  const { christmasEnabled } = useChristmasTheme();
  if (!christmasEnabled) return null;
  const r = prng(hash(seed + "-sprite"));
  const roll = r();
  const kind = SPRITES[index !== undefined ? (index * 5 + 2) % SPRITES.length : Math.floor(roll * SPRITES.length)];
  const dur = 8 + r() * 9;
  const delay = r() * 10;
  const left = r() < 0.5;
  const pos = 8 + r() * 30;
  const scale = 0.82 + r() * 0.36;
  size = Math.round(size * scale);
  return (
    <div
      aria-hidden
      className={`wd-sprite ${className}`}
      style={{
        width: size,
        height: size * 1.17,
        [left ? "left" : "right"]: pos,
        animationDuration: `${dur}s`,
        animationDelay: `${delay}s`,
      }}
    >
      <div className="wd-body">
        <SpriteArt kind={kind} />
      </div>
    </div>
  );
}

/** Üst bar altında yanıp sönen ışık zinciri. */
export function LightString() {
  const { christmasEnabled } = useChristmasTheme();
  if (!christmasEnabled) return null;
  return <div aria-hidden className="wd-lights" />;
}

export function SantaHat({ className = "" }: { className?: string }) {
  const { christmasEnabled } = useChristmasTheme();
  if (!christmasEnabled) return null;
  return (
    <svg aria-hidden viewBox="0 0 40 32" className={`wd-hat ${className}`}>
      <g className="wd-hat-tip">
        <path d="M6 24 Q8 4 28 3 Q24 10 34 22 Z" fill="#e5484d" />
        <circle className="wd-pompom" cx="29" cy="4" r="4" fill="#fff" />
      </g>
      <rect x="3" y="21" width="34" height="8" rx="4" fill="#fff" />
    </svg>
  );
}
