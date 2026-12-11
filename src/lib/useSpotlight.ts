"use client";

import { useEffect } from "react";

/**
 * Belirli aralıklarla, EKRANDA GÖRÜNEN `.hub-spot` öğelerinden rastgele birini vurgular.
 * React state kullanmaz: yalnızca seçilen öğenin data-spot özniteliğini değiştirir,
 * böylece sayfa yeniden çizilmez (eski sürüm tüm ana sayfayı her turda yeniden render ediyordu).
 */
export function useSpotlight(enabled: boolean, intervalMs = 2600, holdMs = 1700) {
  useEffect(() => {
    if (!enabled) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let hold: ReturnType<typeof setTimeout> | undefined;
    let current: HTMLElement | null = null;

    const clear = () => {
      if (current) current.dataset.spot = "false";
      current = null;
    };

    const tick = () => {
      if (document.hidden) return;
      if (document.documentElement.dataset.perfMode === "low") return;
      const vh = window.innerHeight;
      const visible = Array.from(document.querySelectorAll<HTMLElement>(".hub .hub-spot")).filter((el) => {
        if (el === current || el.matches(":hover")) return false;
        const r = el.getBoundingClientRect();
        return r.bottom > 80 && r.top < vh - 40 && r.width > 0;
      });
      if (visible.length === 0) return;
      clear();
      current = visible[Math.floor(Math.random() * visible.length)];
      current.dataset.spot = "true";
      clearTimeout(hold);
      hold = setTimeout(clear, holdMs);
    };

    const first = setTimeout(tick, 900);
    const id = setInterval(tick, intervalMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
      clearTimeout(hold);
      clear();
    };
  }, [enabled, intervalMs, holdMs]);
}
