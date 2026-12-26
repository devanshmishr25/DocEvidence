import path from 'node:path';

export interface ValidatedFileInfo {
  mimeType: 'application/pdf' | 'image/png' | 'image/jpeg';
  extension: '.pdf' | '.png' | '.jpg';
  safeDisplayFilename: string;
}

const PDF_MAGIC = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);

export function sanitizeDisplayFilename(original: string): string {
  const base = path.basename(original).replace(/[^\w.\-()]+/g, '_').trim();
  return (base || 'document').slice(0, 180);
}

export function validateFileMagicAndMime(
  buffer: Buffer,
  declaredMime: string,
  originalFilename: string,
): ValidatedFileInfo | null {
  if (buffer.length < 8) return null;

  const ext = path.extname(originalFilename).toLowerCase();
  const mime = declaredMime.toLowerCase();

  if (buffer.subarray(0, 5).equals(PDF_MAGIC)) {
    if (mime !== 'application/pdf' && mime !== 'application/octet-stream') return null;
    if (ext && ext !== '.pdf') return null;
    return {
      mimeType: 'application/pdf',
      extension: '.pdf',
      safeDisplayFilename: sanitizeDisplayFilename(originalFilename),
    };
  }

  if (buffer.subarray(0, 8).equals(PNG_MAGIC)) {
    if (mime !== 'image/png' && mime !== 'application/octet-stream') return null;
    if (ext && ext !== '.png') return null;
    return {
      mimeType: 'image/png',
      extension: '.png',
      safeDisplayFilename: sanitizeDisplayFilename(originalFilename),
    };
  }

  if (buffer.subarray(0, 3).equals(JPEG_MAGIC)) {
    if (mime !== 'image/jpeg' && mime !== 'image/jpg' && mime !== 'application/octet-stream') {
      return null;
    }
    if (ext && ext !== '.jpg' && ext !== '.jpeg') return null;
    return {
      mimeType: 'image/jpeg',
      extension: '.jpg',
      safeDisplayFilename: sanitizeDisplayFilename(originalFilename),
    };
  }

  return null;
}
