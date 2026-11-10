import { Logger } from '@nestjs/common';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { classifyUpload } from './detected-file-type.helper';
import { SECURITY_CONTENT_SIGNALS } from './security-content.signals';

const logger = new Logger('UploadDisposition');

/**
 * Feature 79 FR-004 - shared upload admission for the upload paths.
 *
 * Returns the content type the caller must store and serve: the DETECTED type
 * when the label agrees, otherwise the non-rendering octet-stream (never the
 * client label). An executable is refused with 415 before any byte is written
 * to storage, so a mislabeled executable is never interpreted or published.
 * Logs the class only (no name, no bytes, no tenant).
 */
export function admitUploadOrThrow(file: {
  mimetype?: string;
  buffer?: Buffer;
}): string {
  const decision = classifyUpload(file.mimetype, file.buffer);
  if (decision.disposition === 'accept') return decision.storedMime;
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
