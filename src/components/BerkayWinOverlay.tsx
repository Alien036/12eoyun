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
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pausedBgAudiosRef = useRef<HTMLAudioElement[]>([]);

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

  const closeOverlay = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    // Daha önce duraklatılan arka plan müziğini (Last Christmas vb.) devam ettir
    pausedBgAudiosRef.current.forEach((bg) => {
      bg.play().catch(() => {});
    });
    pausedBgAudiosRef.current = [];
    setVisible(false);
  };

  useEffect(() => {
    if (!visible) return;

    // Arka planda çalan diğer sesleri (örn. Yılbaşı müziği) geçici olarak duraklat
    const othersPaused: HTMLAudioElement[] = [];
    document.querySelectorAll("audio").forEach((el) => {
      if (el !== audioRef.current && !el.paused) {
        el.pause();
        othersPaused.push(el);
      }
    });
    pausedBgAudiosRef.current = othersPaused;

    const closeGuardTimer = window.setTimeout(() => {
      setCanClose(true);
    }, 900);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeOverlay();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const startAudio = () => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.currentTime = 0;
      audio.volume = 1;
      audio.muted = false;
      setMuted(false);
      const p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          setMuted(true);
        });
      }
    };

    const playTimer = window.setTimeout(startAudio, 30);

    return () => {
      window.clearTimeout(closeGuardTimer);
      window.clearTimeout(playTimer);
      window.removeEventListener("keydown", onKeyDown);
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    };
  }, [visible, playId]);

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused || audio.muted) {
      audio.muted = false;
      audio.volume = 1;
      setMuted(false);
      audio.play().catch(() => {});
    } else {
      audio.muted = true;
      setMuted(true);
    }
  };

  if (!mounted || !visible) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[999999] flex flex-col items-center justify-center bg-black/95 p-2 sm:p-5"
      style={{ width: "100vw", height: "100dvh", position: "fixed", inset: 0 }}
    >
      <audio
        key={playId}
        ref={audioRef}
        src="/audio/berkay1077-win.mp3"
        preload="auto"
        onEnded={closeOverlay}
      />

      {/* Üst Başlık & Kontroller */}
      <div className="mb-2.5 flex w-full max-w-4xl shrink-0 items-center justify-between gap-3 rounded-2xl border-2 border-amber-400 bg-amber-500/25 px-4 py-2.5">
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
            aria-label={muted ? "Müziği Aç" : "Müziği Kapat"}
          >
            {muted ? (
              <>
                <VolumeX className="h-5 w-5" />
                <span>Müziği Aç</span>
              </>
            ) : (
              <Volume2 className="h-5 w-5 text-emerald-300" />
            )}
          </button>

          <button
            type="button"
            disabled={!canClose}
            onClick={closeOverlay}
            className="flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-white/25 bg-rose-600 px-4 text-sm font-black text-white hover:bg-rose-500 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
            <span>Kapat</span>
          </button>
        </div>
      </div>

      {/* Kocaman Tam Ekran Fotoğraf */}
      <div className="relative flex min-h-0 w-full max-w-4xl flex-1 items-center justify-center overflow-hidden rounded-3xl border-4 border-amber-400 bg-black p-1">
        <img
          key={playId}
          src="/images/berkay1077-win.jpg"
          alt="BERKAY1077 KAZANDI!"
          className="h-full max-h-[84dvh] w-full object-contain rounded-2xl"
        />
      </div>
    </div>,
    document.body
  );
}
