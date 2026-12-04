"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Music, Pause, Play, Snowflake, Volume1, Volume2, VolumeX } from "lucide-react";

interface ChristmasOverlayProps {
  themeEnabled: boolean;
  inGame: boolean;
  musicPlaying: boolean;
  musicMuted: boolean;
  musicVolume: number;
  onToggleMusic: () => void;
  onCycleVolume: () => void;
  onToggleTheme: () => void;
}

interface SnowflakeParticle {
  x: number;
  y: number;
  r: number;
  speedY: number;
  speedX: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  alpha: number;
  isStar: boolean;
}

interface SleighFlight {
  id: number;
  route: 0 | 1 | 2 | 3;
}

const LIGHT_COLORS = [
  "#ef4444", // Noel Kırmızısı
  "#fbbf24", // Sıcak Altın
  "#22c55e", // Çam Yeşili
  "#38bdf8", // Buz Mavisi
  "#f472b6", // Şeker Pembesi
  "#fef08a", // Sıcak Beyaz
];

// Detaylı Vektörel Noel Baba & Geyikli Kızak SVG
function SantaSleighSvg() {
  return (
    <svg
      viewBox="0 0 360 115"
      className="h-20 w-auto sm:h-28 drop-shadow-[0_6px_18px_rgba(251,191,36,0.45)]"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Arkadaki Altın Yıldız & Kar Parıltı İzi */}
      <g opacity="0.9">
        <circle cx="18" cy="72" r="3" fill="#fef08a" />
        <circle cx="38" cy="58" r="2.2" fill="#ffffff" />
        <circle cx="52" cy="80" r="2.6" fill="#fbbf24" />
        <path
          d="M26 46 L28 51 L33 53 L28 55 L26 60 L24 55 L19 53 L24 51 Z"
          fill="#fde047"
        />
        <path
          d="M62 40 L63.5 44 L67.5 45.5 L63.5 47 L62 51 L60.5 47 L56.5 45.5 L60.5 44 Z"
          fill="#ffffff"
        />
      </g>

      {/* Kızak Alt Demirleri (Altın Kızak Rayı) */}
      <path
        d="M72 95 C92 98, 148 98, 174 92 C185 89, 192 81, 188 73 C185 69, 179 71, 180 76"
        stroke="#fbbf24"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <line x1="94" y1="84" x2="90" y2="95" stroke="#fbbf24" strokeWidth="3.5" />
      <line x1="152" y1="84" x2="156" y2="94" stroke="#fbbf24" strokeWidth="3.5" />

      {/* Hediye Çuvalı & Kutular */}
      <ellipse cx="96" cy="56" rx="18" ry="16" fill="#92400e" stroke="#451a03" strokeWidth="2" />
      <rect x="82" y="34" width="15" height="15" rx="2" fill="#22c55e" stroke="#14532d" strokeWidth="1.5" />
      <line x1="89.5" y1="34" x2="89.5" y2="49" stroke="#fde047" strokeWidth="2.5" />
      <line x1="82" y1="41.5" x2="97" y2="41.5" stroke="#fde047" strokeWidth="2.5" />
      <rect x="98" y="37" width="13" height="13" rx="2" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1.5" />
      <line x1="104.5" y1="37" x2="104.5" y2="50" stroke="#ef4444" strokeWidth="2" />

      {/* Noel Baba */}
      <g>
        {/* Kırmızı Palto Gövde */}
        <path
          d="M122 66 C122 48, 146 48, 148 66 Z"
          fill="#dc2626"
          stroke="#7f1d1d"
          strokeWidth="2"
        />
        {/* Siyah Kemer ve Altın Toka */}
        <rect x="124" y="59" width="22" height="4.5" fill="#18181b" />
        <rect x="132" y="58.5" width="6" height="5.5" rx="1" fill="#fbbf24" />
        {/* Yüz */}
        <circle cx="136" cy="40" r="9.5" fill="#fed7aa" />
        {/* Kırmızı Yanak & Göz */}
        <circle cx="140" cy="39" r="1.3" fill="#1e293b" />
        <circle cx="142.5" cy="42" r="2" fill="#fb7185" opacity="0.7" />
        {/* Beyaz Sakal */}
        <path
          d="M128 42 C128 53, 145 54, 146 43 C142 45, 134 45, 128 42 Z"
          fill="#ffffff"
        />
        {/* Noel Baba Şapkası */}
        <path
          d="M126 35 C129 22, 144 22, 146 35 Z"
          fill="#dc2626"
        />
        <path
          d="M126 32 C119 29, 114 33, 113 38"
          stroke="#dc2626"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="112" cy="39" r="4" fill="#ffffff" />
        <rect x="125" y="32.5" width="22" height="5" rx="2.5" fill="#ffffff" />
        {/* El Sallayan Kol */}
        <path
          d="M144 54 L156 44"
          stroke="#dc2626"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <circle cx="157" cy="43" r="3.5" fill="#ffffff" />
      </g>

      {/* Kızak Gövdesi (Parlak Noel Kırmızısı + Altın Süs) */}
      <path
        d="M72 58 C78 78, 92 85, 118 85 L158 85 C172 85, 178 74, 174 62 C164 68, 152 70, 144 64 L112 64 C96 64, 82 54, 72 58 Z"
        fill="#dc2626"
        stroke="#7f1d1d"
        strokeWidth="2.5"
      />
      <path
        d="M78 65 C94 74, 152 76, 171 67"
        stroke="#fbbf24"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Altın Dizginler (Geyiklere Bağlanan) */}
      <path
        d="M172 68 Q210 74, 244 60"
        stroke="#fbbf24"
        strokeWidth="2"
        strokeDasharray="4 2"
      />
      <path
        d="M172 68 Q245 78, 308 58"
        stroke="#fde047"
        strokeWidth="1.8"
      />

      {/* 1. REN GEYİĞİ (Arkadaki) */}
      <g transform="translate(208, 34)">
        {/* Bacaklar (Uçuş Pozisyonu) */}
        <path d="M12 34 L2 46" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
        <path d="M22 34 L16 49" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
        <path d="M38 33 L48 45" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
        <path d="M44 31 L58 38" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
        {/* Gövde */}
        <ellipse cx="28" cy="27" rx="20" ry="10.5" fill="#92400e" />
        {/* Kuyruk */}
        <ellipse cx="8" cy="24" rx="4" ry="2.5" fill="#fef3c7" />
        {/* Kırmızı Koşum Çemberi + Çıngırak */}
        <path d="M36 18 Q40 27, 36 36" stroke="#dc2626" strokeWidth="4" />
        <circle cx="39" cy="36" r="2.8" fill="#fbbf24" />
        {/* Boyun & Baş */}
        <path d="M40 22 L48 10" stroke="#92400e" strokeWidth="8.5" strokeLinecap="round" />
        <ellipse cx="54" cy="10" rx="9" ry="5.5" fill="#92400e" />
        <circle cx="56" cy="8.5" r="1.4" fill="#0f172a" />
        <circle cx="62.5" cy="10" r="2" fill="#451a03" />
        {/* Boynuzlar */}
        <path
          d="M49 5 L45 -5 M47 0 L52 -4 M52 5 L55 -6 M53 -1 L59 -4"
          stroke="#d97706"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>

      {/* 2. REN GEYİĞİ — RUDOLPH (Kırmızı Parlayan Burunlu Lider!) */}
      <g transform="translate(274, 24)">
        {/* Bacaklar */}
        <path d="M12 34 L0 44" stroke="#78350f" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M22 34 L15 50" stroke="#78350f" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M38 33 L50 44" stroke="#78350f" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M44 30 L60 35" stroke="#78350f" strokeWidth="4.2" strokeLinecap="round" />
        {/* Gövde */}
        <ellipse cx="28" cy="27" rx="21" ry="11" fill="#a16207" />
        <ellipse cx="8" cy="24" rx="4" ry="2.6" fill="#fef3c7" />
        {/* Kırmızı Şerit & Altın Zil */}
        <path d="M36 17 Q41 27, 36 37" stroke="#ef4444" strokeWidth="4.5" />
        <circle cx="40" cy="37" r="3" fill="#fde047" />
        {/* Boyun & Baş */}
        <path d="M40 22 L49 9" stroke="#a16207" strokeWidth="9" strokeLinecap="round" />
        <ellipse cx="55" cy="9.5" rx="9.5" ry="5.8" fill="#a16207" />
        <circle cx="57" cy="8" r="1.5" fill="#0f172a" />
        {/* Parlayan Kırmızı Rudolph Burnu */}
        <circle cx="65" cy="9.5" r="4.5" fill="#ef4444" opacity="0.45" />
        <circle cx="65" cy="9.5" r="2.7" fill="#ef4444" />
        {/* Boynuzlar */}
        <path
          d="M50 4 L46 -7 M48 -1 L53 -5 M53 4 L57 -8 M55 -2 L61 -5"
          stroke="#f59e0b"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

// Köşe Çam Dalı & Kokina Süslemesi SVG
function CornerHollySvg({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 140 120"
      className={`h-20 w-24 sm:h-28 sm:w-32 drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)] ${
        flip ? "-scale-x-100" : ""
      }`}
      fill="none"
    >
      {/* Çam Dalları */}
      <path
        d="M0 0 C35 6, 78 14, 128 10 C98 24, 65 26, 26 24 Z"
        fill="#14532d"
      />
      <path
        d="M0 0 C14 34, 24 68, 16 112 C34 86, 36 52, 34 22 Z"
        fill="#166534"
      />
      <path
        d="M4 4 C46 22, 82 42, 102 62 C68 54, 42 40, 12 24 Z"
        fill="#15803d"
      />
      {/* Kar Dokunuşları */}
      <path
        d="M16 7 C42 12, 72 15, 108 13"
        stroke="#e0f2fe"
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.75"
      />
      <path
        d="M12 24 C20 46, 22 72, 18 92"
        stroke="#e0f2fe"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.65"
      />
      {/* Kırmızı Fiyonk */}
      <path
        d="M28 24 C16 12, 10 26, 24 30 Z"
        fill="#dc2626"
        stroke="#7f1d1d"
        strokeWidth="1.5"
      />
      <path
        d="M32 24 C46 14, 52 28, 36 31 Z"
        fill="#dc2626"
        stroke="#7f1d1d"
        strokeWidth="1.5"
      />
      <path d="M27 30 L20 48 L28 43 L32 49 L34 30 Z" fill="#b91c1c" />
      {/* 3 Parlak Kokina Meyvesi */}
      <circle cx="30" cy="27" r="5.5" fill="#ef4444" />
      <circle cx="22" cy="34" r="5" fill="#dc2626" />
      <circle cx="38" cy="34" r="5" fill="#ef4444" />
      <circle cx="28.5" cy="25.5" r="1.6" fill="#fecaca" />
      <circle cx="36.5" cy="32.5" r="1.4" fill="#fecaca" />
      {/* Sallanan Küçük Altın Top */}
      <line x1="68" y1="22" x2="68" y2="42" stroke="#fbbf24" strokeWidth="1.8" />
      <circle cx="68" cy="52" r="10.5" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.5" />
      <circle cx="64.5" cy="48.5" r="3" fill="#fef9c3" opacity="0.8" />
    </svg>
  );
}

export default function ChristmasOverlay({
  themeEnabled,
  inGame,
  musicPlaying,
  musicMuted,
  musicVolume,
  onToggleMusic,
  onCycleVolume,
  onToggleTheme,
}: ChristmasOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeFlight, setActiveFlight] = useState<SleighFlight | null>(null);
  const flightCounterRef = useRef(0);

  // 1. 60 FPS GPU-Dostu Canvas Kar Yağışı Efekti
  useEffect(() => {
    if (!themeEnabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const count = inGame ? 48 : 105;
    const flakes: SnowflakeParticle[] = Array.from({ length: count }, () => {
      const layer = Math.random();
      const radius = layer > 0.8 ? 3.2 + Math.random() * 2.4 : 1.2 + Math.random() * 2.1;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: radius,
        speedY: 0.45 + radius * 0.32 + Math.random() * 0.45,
        speedX: -0.25 + Math.random() * 0.65,
        swayAmp: 0.3 + Math.random() * 0.9,
        swaySpeed: 0.008 + Math.random() * 0.018,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.35 + Math.random() * 0.6,
        isStar: layer > 0.86,
      };
    });

    let tick = 0;
    const render = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        f.y += f.speedY;
        f.x += f.speedX + Math.sin(tick * f.swaySpeed + f.phase) * f.swayAmp;

        if (f.y > height + 12) {
          f.y = -12;
          f.x = Math.random() * width;
        }
        if (f.x > width + 12) f.x = -12;
        if (f.x < -12) f.x = width + 12;

        ctx.save();
        ctx.globalAlpha = inGame ? f.alpha * 0.52 : f.alpha;

        if (f.isStar) {
          // Parıldayan 6 kollu kristal kar tanesi
          ctx.translate(f.x, f.y);
          ctx.rotate(tick * 0.01 + f.phase);
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.2;
          for (let k = 0; k < 3; k++) {
            ctx.beginPath();
            ctx.moveTo(-f.r * 1.4, 0);
            ctx.lineTo(f.r * 1.4, 0);
            ctx.stroke();
            ctx.rotate(Math.PI / 3);
          }
        } else {
          ctx.fillStyle = "#f8fafc";
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, [themeEnabled, inGame]);

  // 2. Köşelerden Geçen Noel Babalı Geyikli Kızaklar Zamanlayıcısı
  useEffect(() => {
    if (!themeEnabled) {
      setActiveFlight(null);
      return;
    }

    let clearTimer: number | null = null;
    const launchSleigh = () => {
      const nextId = ++flightCounterRef.current;
      // Oyun içindeyken sadece üst köşelerden (rota 0 veya 1) geçsin ki masayı kapatmasın
      const routePool: (0 | 1 | 2 | 3)[] = inGame ? [0, 1] : [0, 1, 2, 3];
      const route = routePool[nextId % routePool.length];
      setActiveFlight({ id: nextId, route });

      if (clearTimer) window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => {
        setActiveFlight(null);
      }, 10500);
    };

    // Açılışta 1.8 saniye sonra hemen ilk kızak süzülsün
    const initialTimer = window.setTimeout(launchSleigh, 1800);
    const interval = window.setInterval(launchSleigh, inGame ? 26000 : 15500);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  }, [themeEnabled, inGame]);

  // Kızak rota koordinatları
  const getSleighMotion = (route: 0 | 1 | 2 | 3) => {
    if (route === 0) {
      // Sol üst köşeden sağ üst köşeye hafif dalgalanarak
      return {
        initial: { x: "-32vw", y: "11vh", rotate: -3, scaleX: 1, opacity: 0.95 },
        animate: {
          x: "112vw",
          y: ["11vh", "5vh", "12vh", "6vh"],
          rotate: [-3, 3, -4, 2],
          scaleX: 1,
          opacity: [0, 1, 1, 0],
        },
      };
    }
    if (route === 1) {
      // Sağ üst köşeden sol üst köşeye (sola dönük!)
      return {
        initial: { x: "112vw", y: "14vh", rotate: 3, scaleX: -1, opacity: 0.95 },
        animate: {
          x: "-32vw",
          y: ["14vh", "7vh", "15vh", "8vh"],
          rotate: [3, -3, 4, -2],
          scaleX: -1,
          opacity: [0, 1, 1, 0],
        },
      };
    }
    if (route === 2) {
      // Sol alt köşeden sağ üst köşeye çapraz uçuş
      return {
        initial: { x: "-32vw", y: "78vh", rotate: -18, scaleX: 1, opacity: 0.95 },
        animate: {
          x: "112vw",
          y: "8vh",
          rotate: -16,
          scaleX: 1,
          opacity: [0, 1, 1, 0],
        },
      };
    }
    // Sağ alt köşeden sol üst köşeye çapraz uçuş (sola dönük!)
    return {
      initial: { x: "112vw", y: "76vh", rotate: 18, scaleX: -1, opacity: 0.95 },
      animate: {
        x: "-32vw",
        y: "8vh",
        rotate: 16,
        scaleX: -1,
        opacity: [0, 1, 1, 0],
      },
    };
  };

  const bulbCount = 24;

  return (
    <>
      {themeEnabled && (
        <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none">
          {/* 1. 60 FPS Canvas Kar Yağışı */}
          <canvas
            ref={canvasRef}
            className="absolute inset-0 h-full w-full"
          />

          {/* 2. Üst Kenar Renkli Yılbaşı Işıkları & Sallanan Süsler */}
          <div
            className={`absolute top-0 left-0 right-0 flex justify-between px-2 transition-opacity duration-500 ${
              inGame ? "opacity-55" : "opacity-100"
            }`}
          >
            {/* Kavisli yeşil yılbaşı kablosu */}
            <svg
              viewBox="0 0 1200 28"
              preserveAspectRatio="none"
              className="absolute top-0 left-0 h-7 w-full"
            >
              <path
                d="M0 4 Q75 24, 150 6 T300 6 T450 6 T600 6 T750 6 T900 6 T1050 6 T1200 6"
                stroke="#14532d"
                strokeWidth="3.5"
                fill="none"
              />
            </svg>

            {Array.from({ length: bulbCount }).map((_, idx) => {
              const color = LIGHT_COLORS[idx % LIGHT_COLORS.length];
              const dropOffset = idx % 2 === 0 ? "mt-2" : "mt-3.5";
              const showOrnament = !inGame && (idx === 4 || idx === 11 || idx === 19);

              return (
                <div
                  key={idx}
                  className={`relative flex flex-col items-center ${dropOffset}`}
                >
                  {/* Ampul Duy */}
                  <span className="h-1.5 w-2 rounded-t-sm bg-emerald-950 border border-emerald-700/60" />
                  {/* Parlayan Noel Ampulü */}
                  <span
                    className="animate-xmas-twinkle h-3.5 w-2.5 sm:h-4 sm:w-3 rounded-full"
                    style={{
                      backgroundColor: color,
                      color,
                      animationDelay: `${(idx % 6) * 0.35}s`,
                      boxShadow: `0 0 10px ${color}, 0 0 18px ${color}88`,
                    }}
                  />
                  {/* Aralarda Sallanan Yılbaşı Süs Topları (Sadece Ana Menüde) */}
                  {showOrnament && (
                    <div
                      className="animate-ornament-sway mt-0.5 flex flex-col items-center"
                      style={{ animationDelay: `${idx * 0.2}s` }}
                    >
                      <span className="h-3 w-[1.5px] bg-amber-300/80" />
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-white/50 text-[11px] shadow-lg"
                        style={{
                          background:
                            idx === 11
                              ? "radial-gradient(circle at 30% 30%, #fde047, #b45309)"
                              : "radial-gradient(circle at 30% 30%, #fca5a5, #b91c1c)",
                        }}
                      >
                        {idx === 11 ? "⭐" : "❄️"}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* 3. Sol Üst & Sağ Üst Karlı Çam Dalı & Kokina Köşe Süslemeleri (Ana Menüde Tam, Oyun İçinde Hafif) */}
          <div
            className={`absolute top-0 left-0 transition-opacity duration-500 ${
              inGame ? "opacity-30 scale-75 origin-top-left" : "opacity-95"
            }`}
          >
            <CornerHollySvg />
          </div>
          <div
            className={`absolute top-0 right-0 transition-opacity duration-500 ${
              inGame ? "opacity-30 scale-75 origin-top-right" : "opacity-95"
            }`}
          >
            <CornerHollySvg flip />
          </div>

          {/* 4. Ana Menü Alt Kenarında Karlı Kış Tepesi & Minik Çamlar */}
          {!inGame && (
            <div className="absolute bottom-0 left-0 right-0 h-14 opacity-55">
              <svg
                viewBox="0 0 1440 90"
                preserveAspectRatio="none"
                className="h-full w-full"
              >
                <path
                  d="M0 90 L0 58 Q180 28, 380 54 T780 46 T1160 56 T1440 38 L1440 90 Z"
                  fill="url(#snowHillGrad)"
                />
                <defs>
                  <linearGradient id="snowHillGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#f8fafc" stopOpacity="0.12" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          )}

          {/* 5. Köşelerden Süzülen Noel Babalı Geyikli Kızaklar */}
          <AnimatePresence>
            {activeFlight && (
              <motion.div
                key={activeFlight.id}
                initial={getSleighMotion(activeFlight.route).initial}
                animate={getSleighMotion(activeFlight.route).animate}
                exit={{ opacity: 0 }}
                transition={{
                  duration: 9.8,
                  ease: "linear",
                }}
                className={`absolute top-0 left-0 will-change-transform ${
                  inGame ? "opacity-65 scale-75" : "opacity-100"
                }`}
              >
                <SantaSleighSvg />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Oyun İçindeyken Sağ Alt Köşede Ultra Kompakt Yılbaşı Müziği & Tema Kontrol Hapı */}
      {inGame && (
        <div className="fixed bottom-2 right-2 z-40 flex items-center gap-1 rounded-2xl border border-rose-400/40 bg-slate-950/85 px-2 py-1 backdrop-blur-md shadow-[0_0_18px_rgba(244,63,94,0.35)]">
          <button
            type="button"
            onClick={onToggleMusic}
            title={
              musicPlaying
                ? "Last Christmas Müziğini Duraklat"
                : "Last Christmas Müziğini Çal"
            }
            className="flex h-8 items-center gap-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 px-2.5 text-[11px] font-black text-rose-200 transition cursor-pointer"
          >
            {musicPlaying && !musicMuted ? (
              <Pause className="h-3.5 w-3.5 text-amber-300" />
            ) : (
              <Play className="h-3.5 w-3.5 text-emerald-300" />
            )}
            <Music className="h-3.5 w-3.5 text-rose-300" />
          </button>

          <button
            type="button"
            onClick={onCycleVolume}
            title={`Müzik Sesi: %${Math.round(musicVolume * 100)}`}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/5 hover:bg-white/15 text-slate-200 transition cursor-pointer"
          >
            {musicMuted || musicVolume === 0 ? (
              <VolumeX className="h-3.5 w-3.5 text-rose-400" />
            ) : musicVolume < 0.45 ? (
              <Volume1 className="h-3.5 w-3.5 text-amber-300" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-emerald-300" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={themeEnabled ? "Noel Efektlerini Gizle" : "Noel Efektlerini Aç"}
            className={`flex h-8 w-8 items-center justify-center rounded-xl transition cursor-pointer ${
              themeEnabled
                ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/40"
                : "bg-white/5 text-slate-400 hover:text-white"
            }`}
          >
            <Snowflake className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
