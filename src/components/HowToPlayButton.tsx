"use client";

import React, { useState } from "react";
import { HelpCircle } from "lucide-react";
import type { GameKey } from "@/lib/firestore";
import { sound } from "@/lib/sound";
import { HowToPlayModal } from "./HowToPlayModal";

interface HowToPlayButtonProps {
  gameKey: GameKey;
  variant?: "pill" | "tabletop" | "icon";
  className?: string;
}

export function HowToPlayButton({
  gameKey,
  variant = "pill",
  className = "",
}: HowToPlayButtonProps) {
  const [open, setOpen] = useState(false);

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    sound.playClick();
    setOpen(true);
  };

  return (
    <>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={handleOpen}
          title="Nasıl Oynanır?"
          aria-label="Nasıl Oynanır?"
          className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-slate-900 bg-amber-300 text-slate-950 shadow-[0_2px_0_#0f172a] transition hover:scale-105 hover:bg-amber-200 active:translate-y-0.5 active:shadow-none ${className}`}
        >
          <span className="font-monopoly-title text-sm font-black">?</span>
        </button>
      ) : variant === "tabletop" ? (
        <button
          type="button"
          onClick={handleOpen}
          className={`font-monopoly-body inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-slate-900 bg-amber-300 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-[0_3px_0_#0f172a] transition hover:bg-amber-200 active:translate-y-0.5 active:shadow-none ${className}`}
        >
          <HelpCircle className="h-4 w-4" />
          <span>❓ Nasıl Oynanır?</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleOpen}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 hover:text-white active:scale-95 ${className}`}
        >
          <HelpCircle className="h-3.5 w-3.5 text-amber-300" />
          <span>❓ Nasıl Oynanır?</span>
        </button>
      )}

      <HowToPlayModal gameKey={open ? gameKey : null} onClose={() => setOpen(false)} />
    </>
  );
}
