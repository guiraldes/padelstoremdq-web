import { useEffect, useState, type ImgHTMLAttributes } from "react";

/** Recorta el margen transparente de una foto para que el producto llene su espacio. */
async function trimmedUrl(src: string): Promise<string | null> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const width = img.naturalWidth;
  const height = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context || !width || !height) return null;
  context.drawImage(img, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);
  let left = width;
  let top = height;
  let right = 0;
  let bottom = 0;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (data[(y * width + x) * 4 + 3] > 40) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  }
  const cropWidth = right - left + 4;
  const cropHeight = bottom - top + 4;
  if (right <= left || bottom <= top || (cropWidth > width * 0.92 && cropHeight > height * 0.92)) return null;
  const crop = document.createElement("canvas");
  crop.width = cropWidth;
  crop.height = cropHeight;
  crop.getContext("2d")?.drawImage(canvas, 2 - left, 2 - top);
  const blob = await new Promise<Blob | null>((resolve) => crop.toBlob(resolve, "image/webp", 0.92));
  return blob ? URL.createObjectURL(blob) : null;
}

const cache = new Map<string, Promise<string | null>>();

export default function TrimmedImage({ src, ...props }: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const [shown, setShown] = useState(src);
  useEffect(() => {
    let alive = true;
    setShown(src);
    if (!cache.has(src)) cache.set(src, trimmedUrl(src).catch(() => null));
    void cache.get(src)!.then((url) => {
      if (alive && url) setShown(url);
    });
    return () => {
      alive = false;
    };
  }, [src]);
  return <img {...props} src={shown} />;
}
