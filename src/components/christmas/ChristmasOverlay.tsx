"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Gauge, Music, Pause, Play, Snowflake, Volume1, Volume2, VolumeX } from "lucide-react";
import { usePerformance } from "@/lib/performance";

interface ChristmasOverlayProps {
  themeEnabled: boolean;
  inGame: boolean;
  musicPlaying: boolean;
  musicMuted: boolean;
  musicVolume: number;
  onToggleMusic: () => void;
  onCycleVolume: () => void;
  onToggleTheme: () => void;
  onOpenSettings?: () => void;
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

// SAĞ KENAR: Kullanıcının yüklediği görseldeki kırmızı-siyah ekose dikey yılbaşı süsleme afişi (KAPISIZ, sadece süslemeler!)
function RightChristmasBannerSvg() {
  return (
    <svg
      viewBox="0 0 150 560"
      className="h-[78vh] max-h-[680px] w-auto drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)]"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* Kırmızı-Siyah Buffalo Ekose Deseni */}
        <pattern
          id="buffaloPlaid"
          width="30"
          height="30"
          patternUnits="userSpaceOnUse"
        >
          <rect width="30" height="30" fill="#991b1b" />
          <rect width="15" height="15" fill="#dc2626" />
          <rect x="15" y="15" width="15" height="15" fill="#09090b" />
          <rect x="15" y="0" width="15" height="15" fill="#7f1d1d" opacity="0.85" />
          <rect x="0" y="15" width="15" height="15" fill="#7f1d1d" opacity="0.85" />
        </pattern>
      </defs>

      {/* Üst Asma İpi */}
      <path d="M22 30 L75 4 L128 30" stroke="#78350f" strokeWidth="2.5" fill="none" />
      <circle cx="75" cy="5" r="3.5" fill="#fbbf24" />

      {/* Üst ve Alt Ahşap/Metal Çubuklar */}
      <rect x="10" y="28" width="130" height="7" rx="3.5" fill="#18181b" stroke="#fbbf24" strokeWidth="1" />
      <rect x="10" y="544" width="130" height="7" rx="3.5" fill="#18181b" stroke="#fbbf24" strokeWidth="1" />

      {/* Ana Ekose Afiş Gövdesi */}
      <rect
        x="16"
        y="34"
        width="118"
        height="512"
        rx="4"
        fill="url(#buffaloPlaid)"
        stroke="#450a0a"
        strokeWidth="2"
      />
      {/* Köşe Metal Halkaları */}
      <circle cx="24" cy="42" r="3.5" fill="#cbd5e1" stroke="#334155" strokeWidth="1.2" />
      <circle cx="126" cy="42" r="3.5" fill="#cbd5e1" stroke="#334155" strokeWidth="1.2" />
      <circle cx="24" cy="538" r="3.5" fill="#cbd5e1" stroke="#334155" strokeWidth="1.2" />
      <circle cx="126" cy="538" r="3.5" fill="#cbd5e1" stroke="#334155" strokeWidth="1.2" />

      {/* 1. Üst Asılı Sarı Yılbaşı Işıkları */}
      <path d="M18 42 Q75 76, 132 42" stroke="#e2e8f0" strokeWidth="2" fill="none" />
      {[
        { cx: 34, cy: 52 },
        { cx: 55, cy: 61 },
        { cx: 75, cy: 64 },
        { cx: 95, cy: 61 },
        { cx: 116, cy: 52 },
      ].map((b, i) => (
        <g key={i}>
          <circle cx={b.cx} cy={b.cy} r="7.5" fill="#fde047" opacity="0.35" />
          <ellipse cx={b.cx} cy={b.cy + 2} rx="4" ry="5.5" fill="#fef08a" stroke="#f59e0b" strokeWidth="1" />
        </g>
      ))}

      {/* 2. Kurabiye Ev (Gingerbread House) + Yanan Mum */}
      <g transform="translate(26, 86)">
        {/* Çatı Karı */}
        <path d="M4 28 L34 2 L64 28 Z" fill="#b45309" stroke="#fef3c7" strokeWidth="3.5" strokeLinejoin="round" />
        {/* Ev Gövde */}
        <rect x="11" y="27" width="46" height="36" rx="4" fill="#d97706" stroke="#fef3c7" strokeWidth="2" />
        {/* Yuvarlak Pencere */}
        <circle cx="34" cy="44" r="9" fill="#fef3c7" stroke="#92400e" strokeWidth="2" />
        <line x1="34" y1="35" x2="34" y2="53" stroke="#92400e" strokeWidth="1.8" />
        <line x1="25" y1="44" x2="43" y2="44" stroke="#92400e" strokeWidth="1.8" />
        {/* Yanan Beyaz Mum & Yeşil Şamdan */}
        <rect x="82" y="18" width="11" height="36" rx="3" fill="#fffbeb" stroke="#e2e8f0" strokeWidth="1" />
        <path d="M87.5 3 C92 10, 92 16, 87.5 18 C83 16, 83 10, 87.5 3 Z" fill="#fbbf24" />
        <path d="M87.5 8 C89.5 12, 89.5 15, 87.5 16.5 C85.5 15, 85.5 12, 87.5 8 Z" fill="#fef08a" />
        <rect x="77" y="54" width="21" height="5" rx="2.5" fill="#15803d" />
        <rect x="84" y="59" width="7" height="10" fill="#16a34a" />
        <rect x="78" y="68" width="19" height="5" rx="2.5" fill="#15803d" />
      </g>

      {/* 3. İkinci Kurabiye Ev + Baston Şeker */}
      <g transform="translate(24, 166)">
        <path d="M2 24 L30 2 L58 24 Z" fill="#ffffff" stroke="#fde68a" strokeWidth="2" strokeLinejoin="round" />
        <rect x="8" y="24" width="44" height="34" rx="4" fill="#c2410c" stroke="#ffffff" strokeWidth="2" />
        <path d="M23 58 L23 42 C23 36, 37 36, 37 42 L37 58 Z" fill="#7c2d12" stroke="#fef3c7" strokeWidth="2" />
        {/* Baston Şeker (Candy Cane) */}
        <path
          d="M84 56 L84 26 C84 14, 100 14, 100 25"
          stroke="#ffffff"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d="M84 56 L84 26 C84 14, 100 14, 100 25"
          stroke="#ef4444"
          strokeWidth="8"
          strokeDasharray="6 7"
          strokeLinecap="round"
        />
      </g>

      {/* 4. Kırmızı Altın Kızak */}
      <g transform="translate(26, 236)">
        <path
          d="M6 48 L78 48 C88 48, 92 38, 86 32"
          stroke="#f8fafc"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <line x1="24" y1="38" x2="22" y2="48" stroke="#f8fafc" strokeWidth="3" />
        <line x1="62" y1="38" x2="64" y2="48" stroke="#f8fafc" strokeWidth="3" />
        <path
          d="M8 14 C12 34, 24 40, 46 40 L74 40 C82 40, 84 28, 76 22 C66 28, 48 26, 38 18 C28 12, 16 10, 8 14 Z"
          fill="#dc2626"
          stroke="#fbbf24"
          strokeWidth="2.5"
        />
      </g>

      {/* 5. Yeşil Yılbaşı Çelengi + Kırmızı Fiyonk + Altın Çan */}
      <g transform="translate(32, 300)">
        <circle cx="43" cy="40" r="32" stroke="#15803d" strokeWidth="14" />
        <circle cx="43" cy="40" r="32" stroke="#22c55e" strokeWidth="8" strokeDasharray="10 8" />
        {/* Kırmızı Meyveler */}
        {[0, 60, 120, 180, 240, 300].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          return (
            <circle
              key={deg}
              cx={43 + Math.cos(rad) * 32}
              cy={40 + Math.sin(rad) * 32}
              r="3.8"
              fill="#ef4444"
            />
          );
        })}
        {/* Üst Kırmızı Fiyonk */}
        <path d="M43 10 L27 2 L31 18 Z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.2" />
        <path d="M43 10 L59 2 L55 18 Z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.2" />
        <circle cx="43" cy="10" r="4.5" fill="#dc2626" />
        {/* Ortadaki Altın Çan */}
        <path
          d="M32 48 C32 32, 37 24, 43 24 C49 24, 54 32, 54 48 L58 53 L28 53 Z"
          fill="#fbbf24"
          stroke="#b45309"
          strokeWidth="1.8"
        />
        <circle cx="43" cy="55" r="4" fill="#d97706" />
      </g>

      {/* 6. Gülen Altın Yıldız + Karlı Çam Ağacı */}
      <g transform="translate(22, 392)">
        {/* Gülen Yıldız */}
        <path
          d="M32 4 L40 21 L59 23 L45 36 L49 55 L32 45 L15 55 L19 36 L5 23 L24 21 Z"
          fill="#fde047"
          stroke="#d97706"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="26" cy="29" r="2.2" fill="#1e293b" />
        <circle cx="38" cy="29" r="2.2" fill="#1e293b" />
        <circle cx="32" cy="34" r="3.2" fill="#ef4444" />
        {/* Karlı Çam Ağacı */}
        <g transform="translate(64, 4)">
          <rect x="17" y="46" width="8" height="10" fill="#78350f" />
          <path d="M21 4 L4 34 L38 34 Z" fill="#16a34a" />
          <path d="M21 18 L2 48 L40 48 Z" fill="#15803d" />
          <ellipse cx="21" cy="54" rx="20" ry="6" fill="#ffffff" />
          <circle cx="21" cy="3" r="3.5" fill="#fde047" />
        </g>
      </g>

      {/* 7. En Alt: Hediye Kutusu + Geyik Boynuzlu Kırmızı Çan */}
      <g transform="translate(26, 472)">
        {/* Beyaz-Kırmızı Hediye Paketi */}
        <rect x="4" y="18" width="38" height="38" rx="4" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
        <rect x="19" y="18" width="8" height="38" fill="#ef4444" />
        <rect x="4" y="33" width="38" height="8" fill="#ef4444" />
        <path d="M23 18 C14 8, 8 15, 18 18 Z" fill="#dc2626" />
        <path d="M23 18 C32 8, 38 15, 28 18 Z" fill="#dc2626" />

        {/* Geyik Boynuzlu Kırmızı Çan */}
        <g transform="translate(52, 4)">
          <path
            d="M16 14 L10 0 M13 6 L19 2 M30 14 L36 0 M33 6 L27 2"
            stroke="#d97706"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M8 44 C8 22, 14 14, 23 14 C32 14, 38 22, 38 44 L43 49 L3 49 Z"
            fill="#ef4444"
            stroke="#991b1b"
            strokeWidth="2"
          />
          <circle cx="23" cy="52" r="5" fill="#fbbf24" />
        </g>
      </g>
    </svg>
  );
}

// SOL KENAR: Neşeli, El Sallayan, Hediye Çuvallı Noel Baba & Kardan Adam Süslemesi
function LeftSantaDecorSvg() {
  return (
    <svg
      viewBox="0 0 165 560"
      className="h-[78vh] max-h-[680px] w-auto drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)]"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Üst Asma İpi & Koyu Çam Banner Çerçevesi */}
      <path d="M26 30 L82 4 L138 30" stroke="#78350f" strokeWidth="2.5" fill="none" />
      <circle cx="82" cy="5" r="3.5" fill="#fbbf24" />
      <rect x="12" y="28" width="140" height="7" rx="3.5" fill="#18181b" stroke="#fbbf24" strokeWidth="1" />
      <rect x="12" y="544" width="140" height="7" rx="3.5" fill="#18181b" stroke="#fbbf24" strokeWidth="1" />

      {/* Koyu Çam Yeşili + Kırmızı Ekose Kenarlıklı Gövde */}
      <rect
        x="18"
        y="34"
        width="128"
        height="512"
        rx="4"
        fill="#0b3b24"
        stroke="#dc2626"
        strokeWidth="4"
      />
      <rect
        x="24"
        y="40"
        width="116"
        height="500"
        rx="2"
        fill="none"
        stroke="#fbbf24"
        strokeWidth="1.2"
        strokeDasharray="6 4"
        opacity="0.7"
      />

      {/* Kar Taneleri Arka Plan */}
      {[
        [38, 60],
        [126, 68],
        [40, 180],
        [128, 220],
        [36, 390],
        [126, 415],
      ].map(([cx, cy], idx) => (
        <g key={idx} transform={`translate(${cx}, ${cy})`} opacity="0.8">
          <line x1="-6" y1="0" x2="6" y2="0" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="0" y1="-6" x2="0" y2="6" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="-4" y1="-4" x2="4" y2="4" stroke="#ffffff" strokeWidth="1.2" />
          <line x1="4" y1="-4" x2="-4" y2="4" stroke="#ffffff" strokeWidth="1.2" />
        </g>
      ))}

      {/* Üst Altın Yıldız & "HO HO HO!" Rozeti */}
      <path
        d="M82 48 L87 60 L100 61 L90 70 L93 83 L82 76 L71 83 L74 70 L64 61 L77 60 Z"
        fill="#fde047"
        stroke="#d97706"
        strokeWidth="1.5"
      />
      <text
        x="82"
        y="104"
        textAnchor="middle"
        fill="#fef08a"
        fontSize="15"
        fontWeight="900"
        letterSpacing="1"
      >
        HO HO HO!
      </text>

      {/* BÜYÜK SEVİMLİ NOEL BABA FİGÜRÜ */}
      <g transform="translate(22, 122)">
        {/* Arkadaki Hediye Çuvalı */}
        <ellipse cx="96" cy="145" rx="22" ry="32" fill="#92400e" stroke="#451a03" strokeWidth="2.5" />
        <rect x="86" y="102" width="16" height="16" rx="2" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
        <rect x="96" y="108" width="14" height="14" rx="2" fill="#22c55e" stroke="#fde047" strokeWidth="1.5" />

        {/* Noel Baba Çizmeleri */}
        <rect x="34" y="206" width="22" height="24" rx="6" fill="#18181b" />
        <rect x="64" y="206" width="22" height="24" rx="6" fill="#18181b" />
        <ellipse cx="42" cy="228" rx="14" ry="7" fill="#09090b" />
        <ellipse cx="78" cy="228" rx="14" ry="7" fill="#09090b" />

        {/* Kırmızı Gövde / Palto */}
        <path
          d="M22 198 C22 126, 98 126, 98 198 Z"
          fill="#dc2626"
          stroke="#7f1d1d"
          strokeWidth="2.5"
        />
        {/* Beyaz Kürk Etek & Ön Şerit */}
        <rect x="19" y="192" width="82" height="15" rx="7.5" fill="#ffffff" />
        <rect x="54" y="128" width="12" height="68" fill="#ffffff" />

        {/* Siyah Kemer & Büyük Altın Toka */}
        <rect x="23" y="164" width="74" height="12" rx="3" fill="#18181b" />
        <rect x="50" y="161" width="20" height="18" rx="3" fill="#fbbf24" stroke="#92400e" strokeWidth="2" />
        <rect x="55" y="166" width="10" height="8" rx="1" fill="#18181b" />

        {/* Sol Kol (Yukarı El Sallayan!) */}
        <path
          d="M32 142 C14 134, 6 112, 14 96"
          stroke="#dc2626"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <circle cx="15" cy="94" r="9.5" fill="#ffffff" />
        <circle cx="15" cy="87" r="7.5" fill="#dc2626" />

        {/* Sağ Kol (Çuvalı Tutan) */}
        <path
          d="M88 142 C102 150, 104 166, 94 176"
          stroke="#dc2626"
          strokeWidth="15"
          strokeLinecap="round"
        />
        <circle cx="94" cy="176" r="8" fill="#ffffff" />

        {/* Noel Baba Kafası */}
        <circle cx="60" cy="86" r="28" fill="#fed7aa" stroke="#f59e0b" strokeWidth="1.5" />
        {/* Gülümseyen Gözler & Kırmızı Yanaklar */}
        <circle cx="49" cy="80" r="3.2" fill="#0f172a" />
        <circle cx="71" cy="80" r="3.2" fill="#0f172a" />
        <circle cx="50" cy="79" r="1.1" fill="#ffffff" />
        <circle cx="72" cy="79" r="1.1" fill="#ffffff" />
        <circle cx="41" cy="89" r="5" fill="#fb7185" opacity="0.65" />
        <circle cx="79" cy="89" r="5" fill="#fb7185" opacity="0.65" />
        <circle cx="60" cy="88" r="4.5" fill="#ef4444" />

        {/* Gür Beyaz Sakal & Bıyık */}
        <path
          d="M32 92 C28 134, 52 150, 60 150 C68 150, 92 134, 88 92 C78 100, 42 100, 32 92 Z"
          fill="#ffffff"
          stroke="#e2e8f0"
          strokeWidth="1.5"
        />
        <path
          d="M42 96 C48 106, 56 104, 60 98 C64 104, 72 106, 78 96"
          stroke="#e2e8f0"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M53 105 Q60 113, 67 105"
          stroke="#dc2626"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Kırmızı Noel Baba Şapkası + Beyaz Ponpon */}
        <path
          d="M32 68 C36 30, 82 22, 92 64 C99 70, 108 78, 106 90 C96 82, 92 74, 88 68 Z"
          fill="#dc2626"
          stroke="#7f1d1d"
          strokeWidth="2"
        />
        <rect x="28" y="60" width="64" height="14" rx="7" fill="#ffffff" />
        <circle cx="106" cy="92" r="9" fill="#ffffff" />
      </g>

      {/* Alt Bölüm: Küçük Süslü Çam Ağacı + Kardan Adam + Hediyeler */}
      <g transform="translate(28, 396)">
        {/* Çam Ağacı */}
        <rect x="22" y="106" width="12" height="18" fill="#78350f" />
        <path d="M28 14 L4 58 L52 58 Z" fill="#16a34a" />
        <path d="M28 40 L0 86 L56 86 Z" fill="#15803d" />
        <path d="M28 66 L-4 112 L60 112 Z" fill="#166534" />
        <circle cx="28" cy="12" r="6" fill="#fde047" />
        <circle cx="18" cy="52" r="3.5" fill="#ef4444" />
        <circle cx="36" cy="68" r="3.5" fill="#fbbf24" />
        <circle cx="16" cy="84" r="3.5" fill="#38bdf8" />
        <circle cx="38" cy="98" r="3.5" fill="#f472b6" />

        {/* Sevimli Kardan Adam */}
        <g transform="translate(62, 42)">
          <circle cx="24" cy="66" r="20" fill="#ffffff" />
          <circle cx="24" cy="36" r="14" fill="#ffffff" />
          <rect x="12" y="10" width="24" height="14" rx="2" fill="#18181b" />
          <rect x="7" y="21" width="34" height="4" rx="2" fill="#18181b" />
          <rect x="12" y="18" width="24" height="3.5" fill="#dc2626" />
          <circle cx="19" cy="33" r="2" fill="#0f172a" />
          <circle cx="29" cy="33" r="2" fill="#0f172a" />
          <polygon points="24,36 36,39 24,41" fill="#f97316" />
          <rect x="12" y="46" width="24" height="6" rx="3" fill="#ef4444" />
          <circle cx="24" cy="60" r="2.2" fill="#18181b" />
          <circle cx="24" cy="70" r="2.2" fill="#18181b" />
        </g>

        {/* Kar Zemini */}
        <ellipse cx="54" cy="128" rx="56" ry="12" fill="#f8fafc" opacity="0.92" />
      </g>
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
  onOpenSettings,
}: ChristmasOverlayProps) {
  const { settings, isLowPerf } = usePerformance();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeFlight, setActiveFlight] = useState<SleighFlight | null>(null);
  const flightCounterRef = useRef(0);

  const shouldRenderSnow =
    themeEnabled &&
    settings.snowfall &&
    !isLowPerf &&
    !(inGame && settings.quality === "medium");

  const shouldRenderSleigh =
    themeEnabled &&
    settings.flyingSanta &&
    !isLowPerf &&
    !(inGame && settings.quality !== "high");

  // 1. Optimize Edilmiş Düşük CPU/GPU Canvas Kar Yağışı Efekti (FPS Sınırlı & Batch Çizim)
  useEffect(() => {
    if (!shouldRenderSnow) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let lastFrameTime = 0;
    const targetFps = settings.quality === "high" ? (inGame ? 30 : 40) : 26;
    const frameInterval = 1000 / targetFps;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, settings.resolutionScale, 1.25);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize, { passive: true });

    const count =
      settings.quality === "high"
        ? inGame
          ? 24
          : 55
        : 28;

    const flakes: SnowflakeParticle[] = Array.from({ length: count }, () => {
      const layer = Math.random();
      const radius = layer > 0.8 ? 2.8 + Math.random() * 1.8 : 1.2 + Math.random() * 1.8;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: radius,
        speedY: 0.6 + radius * 0.35 + Math.random() * 0.45,
        speedX: -0.25 + Math.random() * 0.55,
        swayAmp: 0.25 + Math.random() * 0.7,
        swaySpeed: 0.012 + Math.random() * 0.02,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.38 + Math.random() * 0.52,
        isStar: settings.quality === "high" && layer > 0.88,
      };
    });

    let tick = 0;
    const render = (now: number) => {
      animId = requestAnimationFrame(render);
      if (document.hidden) return;
      if (now - lastFrameTime < frameInterval) return;
      const dtFactor = Math.min(2.2, (now - lastFrameTime) / 16.67 || 1);
      lastFrameTime = now;

      tick += dtFactor;
      ctx.clearRect(0, 0, width, height);

      // Normal kar tanelerini tek bir renkle save/restore olmadan çiz
      ctx.fillStyle = "#f8fafc";
      const alphaScale = inGame ? 0.5 : 1;

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speedY * dtFactor;
        f.x += (f.speedX + Math.sin(tick * f.swaySpeed + f.phase) * f.swayAmp) * dtFactor;

        if (f.y > height + 10) {
          f.y = -10;
          f.x = Math.random() * width;
        }
        if (f.x > width + 10) f.x = -10;
        if (f.x < -10) f.x = width + 10;

        ctx.globalAlpha = f.alpha * alphaScale;
        if (f.isStar) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.1;
          const r = f.r * 1.3;
          ctx.beginPath();
          ctx.moveTo(f.x - r, f.y);
          ctx.lineTo(f.x + r, f.y);
          ctx.moveTo(f.x, f.y - r);
          ctx.lineTo(f.x, f.y + r);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, [shouldRenderSnow, inGame, settings.quality, settings.resolutionScale]);

  // 2. Köşelerden Geçen Noel Babalı Geyikli Kızaklar Zamanlayıcısı
  useEffect(() => {
    if (!shouldRenderSleigh) {
      setActiveFlight(null);
      return;
    }

    let clearTimer: number | null = null;
    const launchSleigh = () => {
      if (document.hidden) return;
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

    // Açılışta 2.2 saniye sonra ilk kızak süzülsün
    const initialTimer = window.setTimeout(launchSleigh, 2200);
    const interval = window.setInterval(launchSleigh, inGame ? 32000 : 18500);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  }, [shouldRenderSleigh, inGame]);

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

  const bulbCount = isLowPerf ? 12 : 16;

  return (
    <>
      {themeEnabled && !(inGame && isLowPerf) && (
        <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none">
          {/* 1. Optimize Edilmiş Canvas Kar Yağışı */}
          {shouldRenderSnow && (
            <canvas
              ref={canvasRef}
              className="absolute inset-0 h-full w-full"
            />
          )}

          {/* 2. Üst Kenar Renkli Yılbaşı Işıkları & Sallanan Süsler */}
          <div
            className={`absolute top-0 left-0 right-0 flex justify-between px-2 transition-opacity duration-500 ${
              inGame ? "opacity-50" : "opacity-100"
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
              const showOrnament =
                !inGame && !isLowPerf && (idx === 3 || idx === 8 || idx === 13);

              return (
                <div
                  key={idx}
                  className={`relative flex flex-col items-center ${dropOffset}`}
                >
                  {/* Ampul Duy */}
                  <span className="h-1.5 w-2 rounded-t-sm bg-emerald-950 border border-emerald-700/60" />
                  {/* Parlayan Noel Ampulü */}
                  <span
                    className={`${
                      isLowPerf ? "" : "animate-xmas-twinkle"
                    } h-3.5 w-2.5 sm:h-4 sm:w-3 rounded-full`}
                    style={{
                      backgroundColor: color,
                      color,
                      animationDelay: isLowPerf ? undefined : `${(idx % 6) * 0.4}s`,
                      boxShadow: isLowPerf ? undefined : `0 0 8px ${color}`,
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
                        className="flex h-6 w-6 items-center justify-center rounded-full border border-white/50 text-[11px]"
                        style={{
                          background:
                            idx === 8
                              ? "radial-gradient(circle at 30% 30%, #fde047, #b45309)"
                              : "radial-gradient(circle at 30% 30%, #fca5a5, #b91c1c)",
                        }}
                      >
                        {idx === 8 ? "⭐" : "❄️"}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* 3. Sol Üst & Sağ Üst Karlı Çam Dalı & Kokina Köşe Süslemeleri (Mobil/Tablette küçük & şeffaf, geniş ekranda tam) */}
          <div
            className={`absolute top-0 left-0 origin-top-left transition-opacity duration-500 ${
              inGame
                ? "opacity-25 scale-50"
                : "opacity-55 scale-50 sm:scale-65 2xl:scale-100 2xl:opacity-95"
            }`}
          >
            <CornerHollySvg />
          </div>
          <div
            className={`absolute top-0 right-0 origin-top-right transition-opacity duration-500 ${
              inGame
                ? "opacity-25 scale-50"
                : "opacity-55 scale-50 sm:scale-65 2xl:scale-100 2xl:opacity-95"
            }`}
          >
            <CornerHollySvg flip />
          </div>

          {/* 4. Ana Menüde Sol Tarafta Noel Baba & Sağ Tarafta Yılbaşı Süsleme Afişi (Sadece 2xl ≥1536px geniş ekranlarda — tablet/laptop içeriğini kapatmaz!) */}
          {!inGame && (
            <>
              <motion.div
                initial={{ x: -30, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ duration: 0.7, ease: "easeOut" }}
                className="hidden 2xl:flex fixed left-2 top-1/2 -translate-y-1/2 items-center"
              >
                <LeftSantaDecorSvg />
              </motion.div>

              <motion.div
                initial={{ x: 30, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ duration: 0.7, ease: "easeOut" }}
                className="hidden 2xl:flex fixed right-2 top-1/2 -translate-y-1/2 items-center"
              >
                <RightChristmasBannerSvg />
              </motion.div>
            </>
          )}

          {/* 5. Ana Menü Alt Kenarında Karlı Kış Tepesi */}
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
                ? "Christmas Playlist Müziğini Duraklat"
                : "Christmas Playlist Müziğini Çal"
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

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              title="Performans & Çözünürlük Ayarları"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/25 text-indigo-200 border border-indigo-400/40 hover:bg-indigo-500/40 transition cursor-pointer"
            >
              <Gauge className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </>
  );
}
