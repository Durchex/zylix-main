/**
 * next/image loader that lets the browser fetch product photos straight from
 * Cloudinary's CDN, resized and re-encoded there.
 *
 * By default every <Image> goes through Vercel's own image optimizer
 * (/_next/image), which meters each distinct photo-and-size as a "source
 * image" and a "transformation" and bills the traffic again as Vercel
 * bandwidth. A catalog of ~500 products at several sizes each uses up a free
 * plan's image quota in days. Cloudinary already stores these photos and can
 * resize and convert them on the fly (f_auto picks WebP/AVIF per browser,
 * q_auto picks the quality), so Vercel isn't needed in the middle at all.
 */
export default function cloudinaryLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}): string {
  const marker = "/image/upload/";
  if (src.includes("res.cloudinary.com") && src.includes(marker)) {
    const [head, tail] = src.split(marker);
    // c_limit: never upscale a photo beyond its original size.
    const transform = `f_auto,q_${quality ?? "auto"},w_${width},c_limit`;
    return `${head}${marker}${transform}/${tail}`;
  }
  // Files shipped in /public (brand logos, local placeholders) and anything
  // that isn't a Cloudinary photo are served as they are.
  return src;
}
