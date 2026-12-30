import { InternalServerErrorException, Logger } from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { safeContentType } from '../common/safe-content-type';
import type { StorageBucket } from '../common/storage-object';
import {
  classifyUpload,
  type FileLifecycleState,
} from '../common/security-content/detected-file-type.helper';
import { SECURITY_CONTENT_SIGNALS } from '../common/security-content/security-content.signals';
import { attachmentDisposition } from '../common/security-content/context-encoders.helper';

/**
 * Feature 79 FR-004 / US-79.1 - upload admission for the real upload paths.
 *
 * The type is DETECTED from the leading bytes (`classifyUpload`); the client
 * label is only compared against it, never trusted. Outcomes:
 * - empty or unrecognised content: REJECTED with 415
 *   `SECURITY.CONTENT_TYPE.UNSUPPORTED` before any byte reaches storage
 *   (fail-closed; emits `file.rejected`);
 * - an executable, script-capable markup (HTML/SVG/XML) or a label that
 *   disagrees with the detected type: QUARANTINED. The bytes go only to a
 *   server-minted `<tenant>/quarantine/<uuid>` key as the non-rendering
 *   octet-stream; no public URL is computed, no signed URL is minted, the
 *   record carries `lifecycle_state = 'quarantined'` and an empty `file_url`,
 *   and the caller answers 409 `SECURITY.FILE.NOT_USABLE` ("Awaiting safety
 *   check"; emits `file.quarantined`). Promotion out of quarantine is the
 *   feature-73 scan step, not this file;
 * - a label that agrees with the detected type: ADMITTED; the object is stored
 *   and served as the DETECTED type. No scanner exists yet, so an admitted
 *   file is NOT claimed `scanned_usable` (lifecycle_state stays NULL).
 * Every outcome derives a safe storage/display name and an attachment
 * disposition (inline serving needs an allowlisted type on a proven
 * non-script origin; that origin is unproven, so inline is denied). Signals
 * carry the class only: no name, bytes, tenant or path.
 */

export const NON_RENDERING_MIME = 'application/octet-stream';
export const QUARANTINE_PREFIX = 'quarantine';

export type QuarantineReason =
  'executable_content' | 'type_mismatch' | 'script_capable_markup';

export interface UploadAdmission {
  /** `quarantined`, or `null` for an admitted (type-checked, unscanned) file. */
  lifecycleState: Extract<FileLifecycleState, 'quarantined'> | null;
  quarantineReason: QuarantineReason | null;
  detectedMime: string;
  /** Content-Type the storage object is written and served with. */
  storedMime: string;
  /** Sanitised client label kept beside the detected type (Data Model). */
  declaredMime: string;
  safeName: string;
  /** SHA-256 hex digest of the exact admitted bytes. */
  contentDigest: string;
  disposition: string;
}

export interface AdmissibleFile {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
}

const logger = new Logger('UploadAdmission');
// Bidi controls (RLO/LRO/isolates), C0/C1 controls and CR/LF.
// eslint-disable-next-line no-control-regex
const UNSAFE_CHARS = /[\u0000-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/g;

/**
 * Derive a safe storage/display segment from a client filename: last path
 * component only, controls and bidi overrides removed, inner dots collapsed so
 * a double extension (`a.png.exe`) cannot survive, ASCII allowlist, 200 chars.
 */
export function deriveSafeName(name: string | undefined): string {
  const base =
    (name ?? '').replace(UNSAFE_CHARS, '').split(/[\\/]/).pop() ?? '';
  const ascii = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  const lastDot = ascii.lastIndexOf('.');
  const collapsed =
    lastDot > 0
      ? `${ascii.slice(0, lastDot).replace(/\./g, '_')}${ascii.slice(lastDot)}`
      : ascii;
  const cleaned = collapsed.slice(0, 200);
  return /[a-zA-Z0-9]/.test(cleaned) ? cleaned : 'file';
}

/**
 * Attachment disposition for a safe name. Feature 79 FR-007: built only by the
 * reviewed header-context encoder, never a hand-built template.
 */
export function safeDisposition(safeName: string): string {
  return attachmentDisposition(safeName);
}

function emit(event: string, reason: string): void {
  logger.warn(JSON.stringify({ event, reason }));
}

/**
 * Decide admission for one upload. Throws 415 for rejected content; returns an
 * admitted or quarantined decision otherwise. Pure apart from the signal log.
 */
export function admitUpload(file: AdmissibleFile): UploadAdmission {
  const decision = classifyUpload(file.mimetype, file.buffer);
  const quarantinable =
    decision.disposition === 'accept' ||
    decision.reason === 'executable_content' ||
    decision.reason === 'type_mismatch';
  if (decision.disposition === 'reject' && !quarantinable) {
    emit(SECURITY_CONTENT_SIGNALS.fileRejected, decision.reason);
    throw new DomainException(
      ErrorCode.SECURITY_CONTENT_TYPE_UNSUPPORTED,
      'This file type is not allowed',
      { reason: decision.reason },
    );
  }
  const safeName = deriveSafeName(file.originalname);
  const base = {
    detectedMime: decision.detectedMime,
    declaredMime: safeContentType(file.mimetype),
    safeName,
    contentDigest: createHash('sha256').update(file.buffer).digest('hex'),
    disposition: safeDisposition(safeName),
  };
  const quarantineReason: QuarantineReason | null =
    decision.disposition === 'reject'
      ? (decision.reason as QuarantineReason)
      : decision.neutralized
        ? 'script_capable_markup'
        : null;
  if (quarantineReason) {
    return {
      ...base,
      lifecycleState: 'quarantined',
      quarantineReason,
      storedMime: NON_RENDERING_MIME,
      declaredMime: NON_RENDERING_MIME,
    };
  }
  const storedMime =
    decision.disposition === 'accept'
      ? decision.storedMime
      : NON_RENDERING_MIME;
  return { ...base, lifecycleState: null, quarantineReason: null, storedMime };
}

/** Server-minted quarantine key: never carries the client filename. */
export function quarantineObjectPath(tenantId: string): string {
  return `${tenantId}/${QUARANTINE_PREFIX}/${randomUUID()}`;
}

/**
 * Write quarantined bytes as the non-rendering type under a quarantine key.
 * Never computes a public URL or a signed URL. Returns the object key.
 */
export async function putQuarantinedObject(
  bucket: StorageBucket,
  tenantId: string,
  buffer: Buffer,
): Promise<string> {
  const path = quarantineObjectPath(tenantId);
  const { error } = await bucket.upload(path, buffer, {
    contentType: NON_RENDERING_MIME,
    upsert: false,
  });
  if (error) {
    logger.warn(JSON.stringify({ event: 'file.quarantine.store_failed' }));
    throw new InternalServerErrorException('Failed to store the uploaded file');
  }
  return path;
}

/** Emit `file.quarantined` and build the 409 the caller throws. */
export function quarantinedException(
  admission: UploadAdmission,
): DomainException {
  emit(
    SECURITY_CONTENT_SIGNALS.fileQuarantined,
    admission.quarantineReason ?? 'type_mismatch',
  );
  return new DomainException(
    ErrorCode.SECURITY_FILE_NOT_USABLE,
    'Awaiting safety check',
    { lifecycle_state: 'quarantined' },
  );
}

/** The feature-79 columns persisted beside the client label on `documents`. */
export function admissionColumns(admission: UploadAdmission) {
  return {
    file_name: admission.safeName,
    // Quarantined: the non-rendering type; admitted: the verified-compatible
    // client label (served bytes always carry the detected type).
    file_type: admission.declaredMime,
    lifecycle_state: admission.lifecycleState,
    detected_mime: admission.detectedMime,
    safe_name: admission.safeName,
    content_digest: admission.contentDigest,
  };
}
