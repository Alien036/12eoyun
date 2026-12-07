"use client";

import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, X } from "lucide-react";

export default function BerkayWinOverlay() {
  const [visible, setVisible] = useState(false);
  const [playId, setPlayId] = useState(0);
  const [muted, setMuted] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const onBerkayWin = () => {
      setPlayId((prev) => prev + 1);
      setVisible(true);
    };

    window.addEventListener("arcade:berkay1077-win", onBerkayWin);
    return () => {
      window.removeEventListener("arcade:berkay1077-win", onBerkayWin);
    };
  }, []);

  useEffect(() => {
    if (!visible) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setVisible(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const video = videoRef.current;
    if (video) {
      video.currentTime = 0;
      video.muted = false;
      setMuted(false);
      video.play().catch(() => {
        // Tarayıcı sesli otomatik oynatmayı engellerse sessiz başlat
        if (!videoRef.current) return;
        videoRef.current.muted = true;
        setMuted(true);
        videoRef.current.play().catch(() => {});
      });
    }

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [visible, playId]);

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  };

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black/92 p-3 sm:p-6 animate-[berkayPop_0.22s_ease-out]"
      onClick={() => setVisible(false)}
    >
      <style>{`
        @keyframes berkayPop {
          0% { opacity: 0; transform: scale(0.75); }
          100% { opacity: 1; transform: scale(1); }
        }
      `}</style>

      {/* Üst Başlık & Kontroller */}
      <div
        className="mb-3 flex w-full max-w-5xl items-center justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-amber-500/30 via-yellow-400/25 to-amber-500/30 px-4 py-2.5 shadow-[0_0_30px_rgba(251,191,36,0.45)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 text-base sm:text-2xl font-black tracking-wide text-amber-200">
          <span>👑</span>
          <span>BERKAY1077 KAZANDI!</span>
          <span>👑</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/25 bg-black/60 text-white hover:bg-black/80"
            aria-label={muted ? "Sesi Aç" : "Sesi Kapat"}
            title={muted ? "Sesi Aç" : "Sesi Kapat"}
          >
            {muted ? <VolumeX className="h-5 w-5 text-rose-400" /> : <Volume2 className="h-5 w-5 text-emerald-300" />}
          </button>

          <button
            type="button"
            onClick={() => setVisible(false)}
            className="flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-white/25 bg-rose-600 px-3.5 text-sm font-black text-white hover:bg-rose-500"
          >
            <X className="h-4 w-4" />
            <span>Kapat</span>
          </button>
        </div>
      </div>

      {/* Kocaman Video */}
      <div
        className="relative flex max-h-[82vh] w-full max-w-5xl items-center justify-center overflow-hidden rounded-3xl border-4 border-amber-400 bg-black shadow-[0_0_60px_rgba(251,191,36,0.4)]"
        onClick={(e) => e.stopPropagation()}
      >
        <video
          key={playId}
          ref={videoRef}
          src="/videos/berkay1077-win.mp4"
          playsInline
          autoPlay
          controls
          onEnded={() => setVisible(false)}
          className="max-h-[80vh] w-full object-contain"
        />
      </div>
    </div>
  );
}
