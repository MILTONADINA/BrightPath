import { BadRequestException } from '@nestjs/common';
import type { LmsAssignmentFileProfile } from '../lms/lms-assignment-file-profile';
import {
  assertLmsFileReservation,
  LMS_DORMANT_FILE_POLICY,
  LMS_RESERVED_UPLOAD_MODE,
} from '../lms/lms-assignment-file-reservation.helper';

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

/**
 * FR-003 / US-65.3: the server-mediated upload is checked against the dormant D3-FILE
 * ceilings before any object is stored. The signature is sniffed from the bytes, so a
 * renamed executable or an oversized file is refused whatever the caller's role. Called
 * once before any domain read (count 0) and again with the held count before storage.
 */
export function assertUploadReservation(
  profile: LmsAssignmentFileProfile,
  file: UploadedFileLike,
  acceptedCount = 0,
): void {
  assertLmsFileReservation(profile, LMS_DORMANT_FILE_POLICY, {
    declared_name: file.originalname,
    declared_mime: file.mimetype,
    byte_size: file.buffer.length,
    leading_bytes: file.buffer.subarray(0, 16),
    accepted_count: acceptedCount,
    accessibility_text: null,
    transfer_mode: LMS_RESERVED_UPLOAD_MODE,
  });
}
