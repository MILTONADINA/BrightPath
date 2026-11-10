import { BadRequestException } from '@nestjs/common';

/** 50 MB upload ceiling (DoS guard, matches the documents feature budget); never widened. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

export interface UploadedFileLike {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

export function assertUploadedFile(
  file?: UploadedFileLike,
): asserts file is UploadedFileLike {
  if (!file?.buffer) throw new BadRequestException('No file provided');
  if (file.size > MAX_FILE_BYTES || file.buffer.length > MAX_FILE_BYTES) {
    throw new BadRequestException('File exceeds the 50MB limit');
  }
}

/** Sanitise a client filename to a safe storage segment. */
export function safeUploadName(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
  // Never persist an all-separator filename.
  return /[a-zA-Z0-9]/.test(cleaned) ? cleaned : 'file';
}
