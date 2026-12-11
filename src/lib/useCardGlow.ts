"use client";

import { useEffect } from "react";

const SELECTOR = ".hub-card, .hub-row, .hub-podium";

const WINTER_HUES = [352, 142, 44, 200, 330];

function hueFor(el: HTMLElement): number {
  const t = el.textContent ?? "";
  let h = 0;
  for (let i = 0; i < Math.min(t.length, 40); i++) h = (h * 31 + t.charCodeAt(i)) % 360;
  if (document.documentElement.dataset.christmas === "on") return WINTER_HUES[h % WINTER_HUES.length];
  return h;
}

/** Üzerine gelinen karta imleci takip eden ışık, eğim açısı ve kendine özgü renk (hue) verir. */
export function useCardGlow() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.(SELECTOR) as HTMLElement | null;
      if (!el) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        const mode = document.documentElement.dataset.christmas;
        if (!el.dataset.hue || el.dataset.hueMode !== mode) { el.dataset.hue = String(hueFor(el)); el.dataset.hueMode = mode; }
        el.style.setProperty("--h", el.dataset.hue!);
        el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
        el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
        el.style.setProperty("--ry", `${((x - 0.5) * 8).toFixed(2)}deg`);
        el.style.setProperty("--rx", `${((0.5 - y) * 6).toFixed(2)}deg`);
      });
    };
    const onLeave = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.(SELECTOR) as HTMLElement | null;
      if (!el) return;
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerout", onLeave, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onLeave);
    };
  }, []);
}
