import { Logger } from '@nestjs/common';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { classifyUpload } from './detected-file-type.helper';
import { SECURITY_CONTENT_SIGNALS } from './security-content.signals';

const logger = new Logger('UploadDisposition');

/** The non-rendering type a neutralized upload is stored and served as. */
export const NEUTRAL_UPLOAD_MIME = 'application/octet-stream';

/** Why an admitted upload was downgraded to the non-rendering type. */
export type UploadNeutralization = 'script_capable_markup' | 'type_mismatch';

export interface DetectedUploadAdmission {
  /** Type detected from the leading bytes (never the client label). */
  detectedMime: string;
  /** Content-Type the object MUST be stored, recorded and served with. */
  storedMime: string;
  /** Set when the object is stored as the non-rendering octet-stream. */
  neutralized: UploadNeutralization | null;
}

export interface AdmissibleUpload {
  mimetype?: string;
  buffer?: Buffer;
}

/**
 * Feature 79 FR-004 - shared upload admission for the upload paths that do
 * not yet persist a quarantine lifecycle (assignments, submissions, LMS
 * materials, the generic storage proxy). The documents path uses the richer
 * `documents-upload-admission.helper.ts` with a persisted quarantine state.
 *
 * Outcomes, decided from the DETECTED type (`classifyUpload`):
 * - executable content (PE, ELF, Mach-O, shebang, wasm), empty content and
 *   content no signature recognises: REFUSED with 415
 *   `SECURITY.CONTENT_TYPE.UNSUPPORTED` before any byte is written to storage
 *   (fail-closed; emits `file.rejected`). A mislabeled executable is therefore
 *   never stored, interpreted or published;
 * - script-capable markup (HTML/SVG/XML): stored and served ONLY as the
 *   non-rendering `application/octet-stream` (a browser downloads it, it is
 *   never rendered inline);
 * - a label that disagrees with the detected type: stored and served as
 *   `application/octet-stream` (never the client label, never promoted to
 *   the detected type the client did not claim);
 * - a label that agrees with the detected type: the DETECTED type.
 * Logs carry the class only: no filename, no bytes, no tenant, no path.
 */
export function admitDetectedUploadOrThrow(
  file: AdmissibleUpload,
): DetectedUploadAdmission {
  const decision = classifyUpload(file.mimetype, file.buffer);
  if (decision.disposition === 'accept') {
    return {
      detectedMime: decision.detectedMime,
      storedMime: decision.storedMime,
      neutralized: decision.neutralized ?? null,
    };
  }
  if (decision.reason === 'type_mismatch') {
    return {
      detectedMime: decision.detectedMime,
      storedMime: NEUTRAL_UPLOAD_MIME,
      neutralized: 'type_mismatch',
    };
  }
  logger.warn(
    JSON.stringify({
      event: SECURITY_CONTENT_SIGNALS.fileRejected,
      reason: decision.reason,
    }),
  );
  throw new DomainException(
    ErrorCode.SECURITY_CONTENT_TYPE_UNSUPPORTED,
    'This file type is not allowed',
    { reason: decision.reason },
  );
}

/**
 * Returns the content type the caller must store and serve: the DETECTED
 * type when the label agrees, otherwise the non-rendering octet-stream (never
 * the client label). An executable is refused with 415 before any byte is
 * written to storage.
 */
export function admitUploadOrThrow(file: AdmissibleUpload): string {
  return admitDetectedUploadOrThrow(file).storedMime;
}
