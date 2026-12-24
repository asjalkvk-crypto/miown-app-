// Shrinks a photo in the browser before it's uploaded, so people on mobile
// data (a phone camera photo is often 3-8MB) aren't waiting on a huge upload,
// and so loading a grid of photos back down later is faster too.
// Runs entirely on-device via <canvas> — nothing is sent anywhere to do this.
"use client";

export async function compressImage(file, { maxDim = 1600, quality = 0.82 } = {}) {
  // Only touch real images; leave anything else (and anything that fails) as-is.
  if (!file || !file.type || !file.type.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0, w, h);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file; // compression didn't help, keep original
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file; // if anything goes wrong, just upload the original rather than block the user
  }
}
