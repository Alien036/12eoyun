"use client";

import React from "react";
import { Gauge, Sparkles, Snowflake, X, Monitor, Zap } from "lucide-react";
import {
  usePerformance,
  type PerformanceQuality,
} from "@/lib/performance";
import { triggerBerkayWinCelebration } from "@/lib/berkayCelebration";
import { sound } from "@/lib/sound";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  christmasEnabled: boolean;
  onToggleChristmas: () => void;
}

const QUALITY_OPTIONS: {
  id: PerformanceQuality;
  title: string;
  badge: string;
  desc: string;
  accent: string;
}[] = [
  {
    id: "low",
    title: "Düşük (Hızlı / Düşük Çözünürlük)",
    badge: "Kasma Önleyici",
    desc: "Kar yağışı, uçan kızak, bulanıklık ve ağır gölgeler kapatılır. Canvas çözünürlüğü %70'e çekilir. Zayıf PC ve akıllı tahtalar için ideal.",
    accent: "border-emerald-400/70 bg-emerald-500/15 text-emerald-200",
  },
  {
    id: "medium",
    title: "Orta (Dengeli)",
    badge: "Önerilen",
    desc: "Hafif kar yağışı (30 FPS), sadeleştirilmiş yılbaşı ışıkları, arka plan bulanıklığı kapalı. Akıcı ve şık.",
    accent: "border-amber-400/70 bg-amber-500/15 text-amber-200",
  },
  {
    id: "high",
    title: "Yüksek (Tam Efekt)",
    badge: "Güçlü Cihaz",
    desc: "Tüm yılbaşı efektleri, uçan Noel Baba kızağı, yoğun kar ve yüksek çözünürlük aktif.",
    accent: "border-cyan-400/70 bg-cyan-500/15 text-cyan-200",
  },
];

export default function SettingsModal({
  open,
  onClose,
  christmasEnabled,
  onToggleChristmas,
}: SettingsModalProps) {
  const { settings, setQuality, updateSettings } = usePerformance();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/80 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-3xl border-2 border-white/15 bg-slate-900 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Başlık */}
        <div className="flex items-center justify-between border-b border-white/10 bg-slate-950/70 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              <Gauge className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-white">
                Performans & Grafik Ayarları
              </h2>
              <p className="text-xs text-slate-400">
                Cihazına göre çözünürlük ve yılbaşı efektlerini ayarla
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* İçerik */}
        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5">
          {/* Hazır Kalite Profilleri */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              <Monitor className="h-3.5 w-3.5" />
              Grafik & Çözünürlük Modu
            </div>
            <div className="space-y-2">
              {QUALITY_OPTIONS.map((opt) => {
                const active = settings.quality === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setQuality(opt.id);
                    }}
                    className={`w-full cursor-pointer rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? opt.accent
                        : "border-white/10 bg-slate-800/60 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-white">
                        {opt.title}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-slate-950/60 text-slate-400"
                        }`}
                      >
                        {active ? "✓ Seçili" : opt.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300/90">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* İnce Ayarlar */}
          <div className="space-y-2 rounded-2xl border border-white/10 bg-slate-950/50 p-3.5">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              <Zap className="h-3.5 w-3.5" />
              İnce Ayarlar
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl px-2 py-2 hover:bg-white/5">
              <span className="flex items-center gap-2 text-xs font-bold text-slate-200">
                <Snowflake className="h-4 w-4 text-sky-300" />
                Yılbaşı Teması (Süslemeler)
              </span>
              <input
                type="checkbox"
                checked={christmasEnabled}
                onChange={() => {
                  sound.playClick();
                  onToggleChristmas();
                }}
                className="h-4 w-4 accent-emerald-400"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl px-2 py-2 hover:bg-white/5">
              <span className="flex items-center gap-2 text-xs font-bold text-slate-200">
                <span>❄️</span>
                Kar Yağışı Animasyonu
              </span>
              <input
                type="checkbox"
                checked={settings.snowfall}
                onChange={(e) => {
                  sound.playClick();
                  updateSettings({ snowfall: e.target.checked });
                }}
                className="h-4 w-4 accent-emerald-400"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl px-2 py-2 hover:bg-white/5">
              <span className="flex items-center gap-2 text-xs font-bold text-slate-200">
                <span>🛷</span>
                Uçan Noel Baba Kızağı
              </span>
              <input
                type="checkbox"
                checked={settings.flyingSanta}
                onChange={(e) => {
                  sound.playClick();
                  updateSettings({ flyingSanta: e.target.checked });
                }}
                className="h-4 w-4 accent-emerald-400"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl px-2 py-2 hover:bg-white/5">
              <span className="flex items-center gap-2 text-xs font-bold text-slate-200">
                <Sparkles className="h-4 w-4 text-amber-300" />
                Arka Plan Işık & Bulanıklık (Blur)
              </span>
              <input
                type="checkbox"
                checked={settings.backgroundBlur}
                onChange={(e) => {
                  sound.playClick();
                  updateSettings({ backgroundBlur: e.target.checked });
                }}
                className="h-4 w-4 accent-emerald-400"
              />
            </label>

            {/* Çözünürlük Ölçeği */}
            <div className="flex items-center justify-between rounded-xl px-2 py-2">
              <div>
                <div className="text-xs font-bold text-slate-200">
                  Çözünürlük Ölçeği
                </div>
                <div className="text-[11px] text-slate-400">
                  Düşük değerler FPS&apos;i ciddi oranda artırır
                </div>
              </div>
              <div className="flex items-center gap-1">
                {[
                  { label: "Düşük", val: 0.7 },
                  { label: "Normal", val: 1 },
                  { label: "HD", val: 1.25 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      updateSettings({ resolutionScale: opt.val });
                    }}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-black transition ${
                      Math.abs(settings.resolutionScale - opt.val) < 0.05
                        ? "bg-indigo-500 text-white"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
                triggerBerkayWinCelebration("test", true);
              }}
              className="flex-1 cursor-pointer rounded-2xl border border-amber-400/50 bg-amber-500/20 py-3 text-xs font-black text-amber-200 transition hover:bg-amber-500/35"
            >
              👑 Berkay1077 Zafer Ekranını Test Et
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              className="flex-1 cursor-pointer rounded-2xl bg-indigo-500 py-3 text-sm font-black text-white transition hover:bg-indigo-400"
            >
              Tamam, Kaydet
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
