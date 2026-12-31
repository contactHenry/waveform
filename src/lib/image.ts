"use client";
/** Reads an image file, downsizes it (longest edge `max`) and returns a JPEG/PNG data URL for local storage. */
export async function imageFileToDataUrl(file: File, max = 640): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a JPG, PNG or WebP image.");
  if (file.size > 15 * 1024 * 1024) throw new Error("Images up to 15 MB work best.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.86);
  } finally { URL.revokeObjectURL(url); }
}
