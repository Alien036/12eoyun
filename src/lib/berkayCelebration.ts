"use client";

type BerkayListener = (game?: string) => void;

const listeners = new Set<BerkayListener>();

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

export function triggerBerkayWinCelebration(game?: string) {
  if (typeof window === "undefined") return;
  listeners.forEach((fn) => {
    try {
      fn(game);
    } catch {
      // ignore listener errors
    }
  });
  window.dispatchEvent(
    new CustomEvent("arcade:berkay1077-win", {
      detail: { game: game || "arcade", timestamp: Date.now() },
    })
  );
}
