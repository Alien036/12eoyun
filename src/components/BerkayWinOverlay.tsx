"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Volume2, VolumeX, X } from "lucide-react";
import { subscribeBerkayWin } from "@/lib/berkayCelebration";

export default function BerkayWinOverlay() {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [playId, setPlayId] = useState(0);
  const [muted, setMuted] = useState(false);
  const [canClose, setCanClose] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setMounted(true);
    const openCelebration = () => {
      setPlayId((prev) => prev + 1);
      setCanClose(false);
      setVisible(true);
    };

    const unsub = subscribeBerkayWin(openCelebration);
    window.addEventListener("arcade:berkay1077-win", openCelebration);
    return () => {
      unsub();
      window.removeEventListener("arcade:berkay1077-win", openCelebration);
    };
  }, []);

  useEffect(() => {
    if (!visible) return;

    // Yanlışlıkla kazanma anındaki tıklamanın videoyu anında kapatmasını engelle
    const closeGuardTimer = window.setTimeout(() => {
      setCanClose(true);
    }, 1000);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setVisible(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const startPlayback = () => {
      const video = videoRef.current;
      if (!video) return;
      video.currentTime = 0;
      video.volume = 1;
      video.muted = false;
      setMuted(false);
      const p = video.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          const v = videoRef.current;
          if (!v) return;
          v.muted = true;
          setMuted(true);
          v.play().catch(() => {});
        });
      }
    };

    const playTimer = window.setTimeout(startPlayback, 40);

    return () => {
      window.clearTimeout(closeGuardTimer);
      window.clearTimeout(playTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [visible, playId]);

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
    if (!video.muted) {
      video.volume = 1;
      video.play().catch(() => {});
    }
  };

  if (!mounted || !visible) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[999999] flex flex-col items-center justify-center bg-black/95 p-2 sm:p-5"
      style={{ width: "100vw", height: "100dvh", position: "fixed", inset: 0 }}
    >
      {/* Üst Başlık & Kontroller */}
      <div className="mb-2.5 flex w-full max-w-6xl shrink-0 items-center justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-amber-500/25 px-4 py-2.5">
        <div className="flex items-center gap-2 text-lg sm:text-3xl font-black tracking-wide text-amber-200">
          <span>👑</span>
          <span>BERKAY1077 KAZANDI!</span>
          <span>👑</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            className={`flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-sm font-black text-white ${
              muted
                ? "border-amber-300 bg-amber-600 hover:bg-amber-500"
                : "border-white/25 bg-black/70 hover:bg-black"
            }`}
            aria-label={muted ? "Sesi Aç" : "Sesi Kapat"}
          >
            {muted ? (
              <>
                <VolumeX className="h-5 w-5" />
                <span>Sesi Aç</span>
              </>
            ) : (
              <Volume2 className="h-5 w-5 text-emerald-300" />
            )}
          </button>

          <button
            type="button"
            disabled={!canClose}
            onClick={() => setVisible(false)}
            className="flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-white/25 bg-rose-600 px-4 text-sm font-black text-white hover:bg-rose-500 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
            <span>Kapat</span>
          </button>
        </div>
      </div>

      {/* Kocaman Tam Ekran Video */}
      <div className="relative flex min-h-0 w-full max-w-6xl flex-1 items-center justify-center overflow-hidden rounded-3xl border-4 border-amber-400 bg-black">
        <video
          key={playId}
          ref={videoRef}
          src="/videos/berkay1077-win.mp4"
          playsInline
          autoPlay
          controls
          preload="auto"
          onEnded={() => setVisible(false)}
          className="h-full max-h-[84dvh] w-full object-contain"
        />
      </div>
    </div>,
    document.body
  );
}
