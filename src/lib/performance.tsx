"use client";

import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from "react";

export type PerformanceQuality = "high" | "medium" | "low";

export interface PerformanceSettings {
  quality: PerformanceQuality;
  snowfall: boolean;
  flyingSanta: boolean;
  backgroundBlur: boolean;
  /** Canvas / 3D çözünürlük çarpanı (0.65 = düşük çözünürlük, 1 = normal, 1.5 = yüksek) */
  resolutionScale: number;
}

const STORAGE_KEY = "arcade_12e_perf_settings_v1";

export const QUALITY_PRESETS: Record<PerformanceQuality, PerformanceSettings> = {
  high: {
    quality: "high",
    snowfall: true,
    flyingSanta: true,
    backgroundBlur: true,
    resolutionScale: 1.25,
  },
  medium: {
    quality: "medium",
    snowfall: true,
    flyingSanta: false,
    backgroundBlur: false,
    resolutionScale: 1,
  },
  low: {
    quality: "low",
    snowfall: false,
    flyingSanta: false,
    backgroundBlur: false,
    resolutionScale: 0.7,
  },
};

interface PerformanceContextValue {
  settings: PerformanceSettings;
  setQuality: (q: PerformanceQuality) => void;
  updateSettings: (patch: Partial<PerformanceSettings>) => void;
  isLowPerf: boolean;
  isMediumOrLow: boolean;
}

const PerformanceContext = createContext<PerformanceContextValue>({
  settings: QUALITY_PRESETS.medium,
  setQuality: () => {},
  updateSettings: () => {},
  isLowPerf: false,
  isMediumOrLow: true,
});

function detectInitialSettings(): PerformanceSettings {
  if (typeof window === "undefined") return QUALITY_PRESETS.medium;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PerformanceSettings>;
      const base =
        parsed.quality && QUALITY_PRESETS[parsed.quality]
          ? QUALITY_PRESETS[parsed.quality]
          : QUALITY_PRESETS.medium;
      return {
        ...base,
        ...parsed,
      };
    }
  } catch {
    // ignore storage errors
  }

  // Zayıf cihaz veya hareket azaltma tercihini otomatik algıla
  try {
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const cores = navigator.hardwareConcurrency || 4;
    if (prefersReduced || cores <= 2) {
      return QUALITY_PRESETS.low;
    }
    if (cores <= 4) {
      return QUALITY_PRESETS.medium;
    }
  } catch {
    // ignore
  }
  return QUALITY_PRESETS.medium;
}

export function PerformanceProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<PerformanceSettings>(QUALITY_PRESETS.medium);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setSettings(detectInitialSettings());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    const root = document.documentElement;
    root.dataset.perfMode = settings.quality;
    root.dataset.perfBlur = settings.backgroundBlur ? "on" : "off";
  }, [settings, hydrated]);

  const setQuality = useCallback((q: PerformanceQuality) => {
    setSettings({ ...QUALITY_PRESETS[q] });
  }, []);

  const updateSettings = useCallback((patch: Partial<PerformanceSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const value = useMemo<PerformanceContextValue>(
    () => ({
      settings,
      setQuality,
      updateSettings,
      isLowPerf: settings.quality === "low",
      isMediumOrLow: settings.quality !== "high",
    }),
    [settings, setQuality, updateSettings]
  );

  return (
    <PerformanceContext.Provider value={value}>
      {children}
    </PerformanceContext.Provider>
  );
}

export function usePerformance() {
  return useContext(PerformanceContext);
}
