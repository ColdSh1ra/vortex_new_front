import dimensions from '../data/imageDimensions.json';

type ImageInfo = { width: number; height: number; v?: string };

const images = dimensions as Record<string, ImageInfo>;

/** Widths Vercel may resize to: keep in sync with `images.sizes` in vercel.json. */
export const OPTIMIZED_WIDTHS = [64, 96, 128, 160, 256, 384, 512, 640, 828, 1080, 1280, 1600, 1920] as const;
const QUALITY = 75;
const OPTIMIZABLE = /\.(?:png|jpe?g|webp)$/i;

/** Reserve the natural aspect ratio before a local image is downloaded. */
export function imageSize(src: string): { width?: number; height?: number } {
  const info = images[src];
  return info ? { width: info.width, height: info.height } : {};
}

function optimizedUrl(src: string, width: number, version?: string) {
  const source = version ? `${src}?v=${version}` : src;
  return `/_vercel/image?url=${encodeURIComponent(source)}&w=${width}&q=${QUALITY}`;
}

/**
 * Natural size plus, on Vercel, a srcset of resized AVIF/WebP copies (Vercel Image Optimization),
 * so a phone downloads a 256px icon instead of the 500px PNG. `sizes` describes the displayed width
 * (as in CSS); lazy images may start it with `auto`, which supporting browsers replace with the
 * laid-out width. Outside Vercel builds, and for SVGs and unknown files, only the size is returned.
 */
export function responsiveImage(src: string, sizes: string) {
  return { ...imageSize(src), ...responsiveSources(src, sizes) };
}

/** Only the srcset/sizes part, for images whose width and height come from the component. */
export function responsiveSources(src: string, sizes: string): { srcSet?: string; sizes?: string } {
  const info = images[src];
  if (!info || !__IMAGE_OPTIMIZATION__ || !OPTIMIZABLE.test(src)) return {};
  const candidates = OPTIMIZED_WIDTHS.filter((width) => width < info.width);
  if (candidates.length === 0) return {};
  const srcSet = [
    ...candidates.map((width) => `${optimizedUrl(src, width, info.v)} ${width}w`),
    // Full resolution as the last candidate: the original file, never upscaled.
    `${src} ${info.width}w`,
  ].join(', ');
  return { srcSet, sizes };
}
