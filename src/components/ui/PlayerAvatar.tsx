"use client";

import React, { useState, useEffect } from "react";
import { getOptimizedAvatarUrl } from "@/lib/cloudinary";

interface PlayerAvatarProps {
  avatarUrl?: string | null;
  avatar?: string;
  name?: string;
  /** Kapsayıcı sınıfları (boyut, border, bg, ring, text boyutu vb.) */
  className?: string;
  /** Satır içi küçük gösterimler (canlı akış, lider satırı, kompakt rozetler) için */
  inline?: boolean;
}

/**
 * Oyuncu profil fotoğrafını (Cloudinary optimize URL ile) gösterir.
 * Fotoğraf yoksa veya yüklenemezse mevcut emoji avatar yapısına sorunsuz geri döner.
 */
export default function PlayerAvatar({
  avatarUrl,
  avatar = "🚀",
  name,
  className = "",
  inline = false,
}: PlayerAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [avatarUrl]);

  const optimizedUrl = getOptimizedAvatarUrl(avatarUrl);
  const showPhoto = Boolean(optimizedUrl) && !failed;

  if (inline) {
    if (showPhoto) {
      return (
        <img
          src={optimizedUrl}
          alt={name ? `${name} profil fotoğrafı` : "Profil fotoğrafı"}
          onError={() => setFailed(true)}
          loading="lazy"
          decoding="async"
          className={`inline-block shrink-0 rounded-full object-cover ring-1 ring-white/25 ${
            className || "h-5 w-5"
          }`}
        />
      );
    }
    return <span className={className ? undefined : "leading-none"}>{avatar}</span>;
  }

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden ${className}`}
    >
      {showPhoto ? (
        <img
          src={optimizedUrl}
          alt={name ? `${name} profil fotoğrafı` : "Profil fotoğrafı"}
          onError={() => setFailed(true)}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="leading-none">{avatar}</span>
      )}
    </div>
  );
}
