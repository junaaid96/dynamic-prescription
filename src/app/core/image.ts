/**
 * Signature / stamp images are downscaled and compressed in the browser before
 * they are stored, so they fit comfortably in localStorage (~5 MB per site).
 */
export interface ProcessedImage { dataUrl: string; width: number; height: number; bytes: number }

export const MAX_IMAGE_BYTES = 200 * 1024;

export async function processImage(file: Blob, opts: { maxPx: number; removeWhite: boolean }): Promise<ProcessedImage> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file (PNG, JPG or WebP).');
  if (file.size > 15 * 1024 * 1024) throw new Error('That image is larger than 15 MB.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, opts.maxPx / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot process images.');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  if (opts.removeWhite) {
    // Make paper-white pixels transparent so the ink sits cleanly on the pad.
    const img = ctx.getImageData(0, 0, w, h);
    const px = img.data;
    for (let i = 0; i < px.length; i += 4) {
      const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
      if (lum > 225) px[i + 3] = 0;
      else if (lum > 180) px[i + 3] = Math.round(px[i + 3] * ((225 - lum) / 45));
    }
    ctx.putImageData(img, 0, 0);
  }
  let dataUrl = '';
  for (const q of [0.85, 0.7, 0.55, 0.4]) {
    dataUrl = canvas.toDataURL('image/webp', q);
    if (!dataUrl.startsWith('data:image/webp')) dataUrl = canvas.toDataURL('image/png');
    if (approxBytes(dataUrl) <= MAX_IMAGE_BYTES) break;
  }
  const bytes = approxBytes(dataUrl);
  if (bytes > MAX_IMAGE_BYTES) throw new Error('The image is still too large after compression; crop it closer to the signature or stamp.');
  return { dataUrl, width: w, height: h, bytes };
}

export function approxBytes(dataUrl: string): number {
  const i = dataUrl.indexOf(',');
  return Math.round(((dataUrl.length - i - 1) * 3) / 4);
}
