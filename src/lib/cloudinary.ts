// Cloudinary Unsigned Upload & Client-Side Görsel Sıkıştırma Yardımcıları
// Not: Unsigned upload kullanıldığı için kesinlikle API Key veya API Secret içermez.

export const CLOUDINARY_CLOUD_NAME =
  process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() || "CLOUD_NAME_BURAYA";

export const CLOUDINARY_UPLOAD_PRESET = "12 e oyun";

export const ALLOWED_AVATAR_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_RAW_AVATAR_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_AVATAR_DIMENSION = 400; // Maksimum 400x400 px
export const AVATAR_COMPRESSION_QUALITY = 0.78; // 0.75 - 0.8 aralığı

const CLOUDINARY_AVATAR_TRANSFORM = "c_fill,g_face,w_200,h_200,q_auto,f_auto";

export interface CompressedAvatarResult {
  file: File;
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
  mimeType: string;
}

/**
 * Seçilen ham görsel dosyasını tür (JPEG/PNG/WebP) ve boyut (maks 10 MB) açısından doğrular.
 */
export function validateAvatarFile(file: File): string | null {
  const mime = (file.type || "").toLowerCase();
  const isAllowed = (ALLOWED_AVATAR_MIME_TYPES as readonly string[]).includes(
    mime
  );
  if (!isAllowed) {
    return "Sadece JPEG, PNG veya WebP formatında görsel dosyaları yükleyebilirsiniz.";
  }

  if (file.size > MAX_RAW_AVATAR_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return `Seçilen görsel çok büyük (${sizeMb} MB). Lütfen 10 MB'dan küçük bir fotoğraf seçin.`;
  }

  return null;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(
        new Error(
          "Görsel okunamadı. Lütfen bozuk olmayan bir JPEG, PNG veya WebP dosyası seçin."
        )
      );
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Görseli tarayıcı tarafında HTML5 Canvas ile merkezden kareye kırpar,
 * maksimum 400x400 px boyutuna küçültür ve WebP (desteklenmiyorsa JPEG) olarak sıkıştırır.
 */
export async function compressAvatarImage(
  file: File
): Promise<CompressedAvatarResult> {
  const validationError = validateAvatarFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const img = await loadImageElement(file);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  if (!srcWidth || !srcHeight) {
    throw new Error("Görsel boyutları algılanamadı.");
  }

  // Merkezden kareye kırpma (center-crop) ve maksimum 400x400 px ölçekleme
  const cropSide = Math.min(srcWidth, srcHeight);
  const sx = Math.floor((srcWidth - cropSide) / 2);
  const sy = Math.floor((srcHeight - cropSide) / 2);
  const targetSize = Math.min(MAX_AVATAR_DIMENSION, cropSide);

  const canvas = document.createElement("canvas");
  canvas.width = targetSize;
  canvas.height = targetSize;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Tarayıcı görsel sıkıştırmayı (Canvas) desteklemiyor.");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    img,
    sx,
    sy,
    cropSide,
    cropSide,
    0,
    0,
    targetSize,
    targetSize
  );

  // Önce image/webp dene; tarayıcı desteklemiyorsa image/jpeg'e düş
  let blob = await canvasToBlob(
    canvas,
    "image/webp",
    AVATAR_COMPRESSION_QUALITY
  );
  let outputMime = "image/webp";

  if (!blob || blob.type !== "image/webp") {
    blob = await canvasToBlob(
      canvas,
      "image/jpeg",
      AVATAR_COMPRESSION_QUALITY
    );
    outputMime = "image/jpeg";
  }

  if (!blob) {
    throw new Error("Görsel sıkıştırılamadı. Lütfen tekrar deneyin.");
  }

  const extension = outputMime === "image/webp" ? "webp" : "jpg";
  const compressedFile = new File([blob], `profile-avatar.${extension}`, {
    type: outputMime,
    lastModified: Date.now(),
  });

  return {
    file: compressedFile,
    width: targetSize,
    height: targetSize,
    originalBytes: file.size,
    compressedBytes: compressedFile.size,
    mimeType: outputMime,
  };
}

/**
 * Sıkıştırılmış profil fotoğrafını Cloudinary Unsigned Upload endpoint'ine yükler
 * ve dönen `secure_url` değerini döndürür.
 */
export async function uploadProfilePhotoToCloudinary(
  file: File | Blob
): Promise<string> {
  if (
    !CLOUDINARY_CLOUD_NAME ||
    CLOUDINARY_CLOUD_NAME === "CLOUD_NAME_BURAYA"
  ) {
    throw new Error(
      "Cloudinary Cloud Name henüz tanımlanmamış. Lütfen .env.local dosyasına NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME değerini ekleyin."
    );
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    CLOUDINARY_CLOUD_NAME
  )}/image/upload`;

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new Error(
      "Cloudinary sunucusuna bağlanılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin."
    );
  }

  let data: { secure_url?: string; error?: { message?: string } } | null = null;
  try {
    data = (await response.json()) as {
      secure_url?: string;
      error?: { message?: string };
    };
  } catch {
    data = null;
  }

  if (!response.ok || !data?.secure_url) {
    const serverMsg = data?.error?.message;
    throw new Error(
      serverMsg
        ? `Fotoğraf yüklenemedi: ${serverMsg}`
        : `Fotoğraf yüklenemedi (HTTP ${response.status}). Upload preset ayarlarını kontrol edin.`
    );
  }

  return data.secure_url;
}

/**
 * Cloudinary profil fotoğrafı URL'lerine gösterim optimizasyonu için
 * `c_fill,g_face,w_200,h_200,q_auto,f_auto` dönüşüm parametrelerini uygular.
 */
export function getOptimizedAvatarUrl(url?: string | null): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  // Yerel önizleme (blob: veya data:) URL'lerine dokunma
  if (trimmed.startsWith("blob:") || trimmed.startsWith("data:")) {
    return trimmed;
  }

  const marker = "/image/upload/";
  const idx = trimmed.indexOf(marker);
  if (idx === -1 || !trimmed.includes("res.cloudinary.com")) {
    return trimmed;
  }

  const afterMarker = trimmed.slice(idx + marker.length);
  if (afterMarker.startsWith(`${CLOUDINARY_AVATAR_TRANSFORM}/`)) {
    return trimmed;
  }

  const prefix = trimmed.slice(0, idx + marker.length);
  return `${prefix}${CLOUDINARY_AVATAR_TRANSFORM}/${afterMarker}`;
}
