"use client";

type BerkayListener = (game?: string) => void;

const listeners = new Set<BerkayListener>();
let lastTriggerAt = 0;

export function subscribeBerkayWin(fn: BerkayListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function isBerkay1077Player(
  player?: { id?: string; name?: string; isBot?: boolean } | null
): boolean {
  if (!player || player.isBot) return false;
  const normName = (player.name || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  const normId = (player.id || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  return (
    normName === "berkay1077" ||
    normId === "berkay1077" ||
    normName.includes("berkay1077") ||
    normId.includes("berkay1077")
  );
}

export function triggerBerkayWinCelebration(game?: string, force = false) {
  if (typeof window === "undefined") return;
  const now = Date.now();
  if (!force && now - lastTriggerAt < 2500) return;
  lastTriggerAt = now;
  listeners.forEach((fn) => {
    try {
      fn(game);
    } catch {
      // ignore listener errors
    }
  });
  window.dispatchEvent(
    new CustomEvent("arcade:berkay1077-win", {
      detail: { game: game || "arcade", timestamp: now },
    })
  );
}
