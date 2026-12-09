"use client";

import React, { useRef, useState } from "react";
import { Camera, Loader2, Trash2, Upload, AlertCircle, CheckCircle2 } from "lucide-react";
import {
  compressAvatarImage,
  type CompressedAvatarResult,
} from "@/lib/cloudinary";
import PlayerAvatar from "@/components/ui/PlayerAvatar";

interface ProfilePhotoUploaderProps {
  /** Şu an gösterilen fotoğraf URL'si (yerel önizleme veya mevcut Cloudinary URL'si) */
  previewUrl: string;
  /** Fotoğraf yoksa gösterilecek varsayılan emoji */
  fallbackAvatar: string;
  /** Çerçeve sınıfları */
  frameClassName?: string;
  /** Yükleme veya kaydetme sürüyorsa kontrolleri kilitle */
  uploading?: boolean;
  /** Yeni sıkıştırılmış dosya hazır olduğunda çağrılır */
  onFilePrepared: (result: CompressedAvatarResult, objectUrl: string) => void;
  /** Kullanıcı mevcut/seçili fotoğrafı kaldırdığında çağrılır */
  onRemovePhoto: () => void;
  /** Hata mesajı üst bileşene de bildirilebilir */
  onError?: (message: string | null) => void;
  /** Kompakt görünüm (ör. yeni profil oluşturma formu) */
  compact?: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export default function ProfilePhotoUploader({
  previewUrl,
  fallbackAvatar,
  frameClassName = "from-cyan-500/30 to-sky-700/40 ring-2 ring-cyan-400",
  uploading = false,
  onFilePrepared,
  onRemovePhoto,
  onError,
  compact = false,
}: ProfilePhotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [preparedInfo, setPreparedInfo] = useState<{
    width: number;
    height: number;
    compressedBytes: number;
    mimeType: string;
  } | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    // Aynı dosyayı tekrar seçebilmek için input değerini temizle
    e.target.value = "";
    if (!selected) return;

    setLocalError(null);
    onError?.(null);
    setCompressing(true);

    try {
      const compressed = await compressAvatarImage(selected);
      const objectUrl = URL.createObjectURL(compressed.file);
      setPreparedInfo({
        width: compressed.width,
        height: compressed.height,
        compressedBytes: compressed.compressedBytes,
        mimeType: compressed.mimeType,
      });
      onFilePrepared(compressed, objectUrl);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Görsel hazırlanırken bir hata oluştu.";
      setLocalError(msg);
      onError?.(msg);
    } finally {
      setCompressing(false);
    }
  };

  const handleRemove = () => {
    setLocalError(null);
    setPreparedInfo(null);
    onError?.(null);
    onRemovePhoto();
  };

  const isBusy = compressing || uploading;

  return (
    <div className="space-y-2">
      <label className="block text-xs font-bold text-slate-300">
        Profil Fotoğrafı{" "}
        <span className="font-normal text-slate-400">(İsteğe Bağlı)</span>
      </label>

      <div
        className={`flex items-center gap-3 rounded-2xl border border-white/12 bg-slate-900/80 ${
          compact ? "p-2.5" : "p-3"
        }`}
      >
        <div className="relative shrink-0">
          <PlayerAvatar
            avatarUrl={previewUrl}
            avatar={fallbackAvatar}
            className={`${
              compact ? "h-12 w-12 text-2xl rounded-xl" : "h-14 w-14 text-2xl rounded-2xl"
            } bg-gradient-to-br ${frameClassName}`}
          />
          {isBusy && (
            <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-slate-950/75">
              <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              disabled={isBusy}
              className="hidden"
            />

            <button
              type="button"
              disabled={isBusy}
              onClick={() => inputRef.current?.click()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 hover:bg-cyan-500/25 px-3 py-1.5 text-xs font-extrabold text-cyan-200 transition disabled:opacity-50 cursor-pointer"
            >
              {isBusy ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {compressing ? "Sıkıştırılıyor..." : "Yükleniyor..."}
                </>
              ) : previewUrl ? (
                <>
                  <Camera className="h-3.5 w-3.5" /> Fotoğrafı Değiştir
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" /> Fotoğraf Seç
                </>
              )}
            </button>

            {previewUrl && !isBusy && (
              <button
                type="button"
                onClick={handleRemove}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 transition cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Kaldır
              </button>
            )}
          </div>

          {preparedInfo && previewUrl ? (
            <div className="flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
              <CheckCircle2 className="h-3 w-3 shrink-0" />
              <span>
                Hazır: {preparedInfo.width}×{preparedInfo.height} •{" "}
                {preparedInfo.mimeType === "image/webp" ? "WebP" : "JPEG"} •{" "}
                {formatBytes(preparedInfo.compressedBytes)}
              </span>
            </div>
          ) : (
            <p className="text-[10px] text-slate-400 leading-snug">
              JPEG, PNG veya WebP • Maks. 10 MB • Otomatik 400×400 kare sıkıştırma
            </p>
          )}
        </div>
      </div>

      {localError && (
        <div className="flex items-start gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-[11px] font-semibold text-rose-200">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-rose-300" />
          <span>{localError}</span>
        </div>
      )}
    </div>
  );
}
