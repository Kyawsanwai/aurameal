import { Camera, CameraDirection, CameraResultType, CameraSource } from "@capacitor/camera";
import { Capacitor } from "@capacitor/core";

export interface ProcessedPhoto {
  analysisDataUrl: string;
  analysisBase64: string;
  thumbnailDataUrl: string;
  width: number;
  height: number;
}

export class PhotoCaptureError extends Error {
  code: "permission_denied" | "failed";

  constructor(code: "permission_denied" | "failed", message: string) {
    super(message);
    this.name = "PhotoCaptureError";
    this.code = code;
  }
}

export function computeScaledSize(
  width: number,
  height: number,
  maxSide: number,
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const longest = Math.max(safeW, safeH);
  if (longest <= maxSide) {
    return { width: safeW, height: safeH };
  }
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

export function stripDataUrlPrefix(dataUrl: string): string {
  const idx = dataUrl.indexOf(",");
  if (dataUrl.startsWith("data:") && idx !== -1) {
    return dataUrl.slice(idx + 1);
  }
  return dataUrl;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new PhotoCaptureError("failed", "Could not decode image."));
    img.src = src;
  });
}

function renderResizedJpeg(
  img: HTMLImageElement,
  maxSide: number,
  quality: number,
): { dataUrl: string; width: number; height: number } {
  const { width, height } = computeScaledSize(
    img.naturalWidth || img.width,
    img.naturalHeight || img.height,
    maxSide,
  );
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new PhotoCaptureError("failed", "Canvas 2D context unavailable.");
  }
  ctx.drawImage(img, 0, 0, width, height);
  return { dataUrl: canvas.toDataURL("image/jpeg", quality), width, height };
}

async function processImageSrc(src: string): Promise<ProcessedPhoto> {
  const img = await loadImageElement(src);
  const analysis = renderResizedJpeg(img, 1024, 0.85);
  const thumb = renderResizedJpeg(img, 160, 0.7);
  return {
    analysisDataUrl: analysis.dataUrl,
    analysisBase64: stripDataUrlPrefix(analysis.dataUrl),
    thumbnailDataUrl: thumb.dataUrl,
    width: analysis.width,
    height: analysis.height,
  };
}

export async function processImageBlob(blob: Blob): Promise<ProcessedPhoto> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    return await processImageSrc(objectUrl);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function processImageFile(file: File): Promise<ProcessedPhoto> {
  return processImageBlob(file);
}

export async function captureMealPhoto(
  source: "camera" | "gallery",
): Promise<ProcessedPhoto | null> {
  if (!Capacitor.isNativePlatform()) {
    throw new PhotoCaptureError("failed", "Use the file picker on web preview.");
  }
  try {
    const result = await Camera.getPhoto({
      resultType: CameraResultType.DataUrl,
      source: source === "camera" ? CameraSource.Camera : CameraSource.Photos,
      direction: source === "camera" ? CameraDirection.Rear : undefined,
      quality: 90,
      allowEditing: false,
      correctOrientation: true,
    });
    if (!result.dataUrl) return null;
    return await processImageSrc(result.dataUrl);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const lower = msg.toLowerCase();
    if (lower.includes("cancel") || lower.includes("no image picked")) {
      return null;
    }
    if (lower.includes("permission") || lower.includes("denied")) {
      throw new PhotoCaptureError(
        "permission_denied",
        source === "camera"
          ? "Camera permission was denied. You can allow it in Settings or pick a photo instead."
          : "Photo library permission was denied.",
      );
    }
    throw new PhotoCaptureError("failed", "Could not capture meal photo. Please try again.");
  }
}
