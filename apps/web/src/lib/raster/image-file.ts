import { type ImportWarning } from '@siteplan/domain';

export const MAX_RASTER_DIMENSION_PX = 4096;
export const MAX_RASTER_FILE_BYTES = 40 * 1024 * 1024;
export const LARGE_EMBEDDED_IMAGE_CHARS = 8_000_000;
const OUTPUT_QUALITY = 0.88;

export const SUPPORTED_RASTER_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export interface PreparedRasterImage {
  readonly dataUrl: string;
  readonly mimeType: string;
  readonly pixelWidth: number;
  readonly pixelHeight: number;
  readonly originalPixelWidth: number;
  readonly originalPixelHeight: number;
  readonly downscaled: boolean;
  readonly fileHash: string;
  readonly warnings: readonly ImportWarning[];
}

interface DecodedImage {
  readonly source: CanvasImageSource;
  readonly width: number;
  readonly height: number;
  readonly dispose: () => void;
}

async function decodeWithImageElement(file: File): Promise<DecodedImage> {
  const url = URL.createObjectURL(file);
  const image = new Image();

  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('The browser could not decode this image.'));
      image.src = url;
    });

    return {
      source: image,
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
      dispose: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        dispose: () => bitmap.close(),
      };
    } catch {
      // Fall through to the <img> decoder for browsers/formats where
      // createImageBitmap is incomplete.
    }
  }

  return decodeWithImageElement(file);
}

async function hashFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();

  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }

  // Non-cryptographic fallback for browsers without Web Crypto.
  let hash = 2166136261;
  for (const byte of new Uint8Array(buffer)) {
    hash ^= byte;
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a_${(hash >>> 0).toString(16)}_${buffer.byteLength}`;
}

function parseDataUrlMimeType(dataUrl: string): string {
  const match = /^data:([^;,]+)[;,]/.exec(dataUrl);
  return match?.[1] || 'image/webp';
}

/**
 * Decode, downscale and embed an image in a project-safe data URL.
 * Images larger than 4096 px on their longest edge are reduced to keep the
 * saved .siteplan.json portable.
 */
export async function prepareRasterImage(
  file: File,
  maxDimension = MAX_RASTER_DIMENSION_PX
): Promise<PreparedRasterImage> {
  if (
    !(SUPPORTED_RASTER_MIME_TYPES as readonly string[]).includes(file.type) &&
    !/\.(png|jpe?g|webp)$/i.test(file.name)
  ) {
    throw new Error('Unsupported image type. Use PNG, JPEG or WebP.');
  }

  if (file.size > MAX_RASTER_FILE_BYTES) {
    throw new Error(
      `Image is too large (${(file.size / (1024 * 1024)).toFixed(
        1
      )} MB). The limit is 40 MB; export a smaller plan or orthomosaic.`
    );
  }

  const decoded = await decodeImage(file);

  try {
    if (!decoded.width || !decoded.height) {
      throw new Error('The image has no readable pixel dimensions.');
    }

    const longestEdge = Math.max(decoded.width, decoded.height);
    const scale = Math.min(1, maxDimension / longestEdge);
    const pixelWidth = Math.max(1, Math.round(decoded.width * scale));
    const pixelHeight = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('The browser could not create a drawing canvas.');

    // Flatten transparency onto white so JPEG/WebP users do not get dark plan
    // backgrounds after export.
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pixelWidth, pixelHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(decoded.source, 0, 0, pixelWidth, pixelHeight);

    const dataUrl = canvas.toDataURL('image/webp', OUTPUT_QUALITY);
    const warnings: ImportWarning[] = [];

    if (scale < 1) {
      warnings.push({
        code: 'RASTER_DOWNSCALED',
        message: `Image downscaled from ${decoded.width}×${decoded.height} to ${pixelWidth}×${pixelHeight} px so it can be embedded in the project file.`,
      });
    }

    if (dataUrl.length > LARGE_EMBEDDED_IMAGE_CHARS) {
      warnings.push({
        code: 'RASTER_LARGE_EMBED',
        message:
          'This image remains large after compression. Projects containing it will be several megabytes; consider using a lower-resolution export for planning.',
      });
    }

    return {
      dataUrl,
      mimeType: parseDataUrlMimeType(dataUrl),
      pixelWidth,
      pixelHeight,
      originalPixelWidth: decoded.width,
      originalPixelHeight: decoded.height,
      downscaled: scale < 1,
      fileHash: await hashFile(file),
      warnings,
    };
  } finally {
    decoded.dispose();
  }
}
