import { Logger } from '@nestjs/common';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  attachmentDisposition,
  validateHeaderValue,
} from './context-encoders.helper';
import { SECURITY_CONTENT_SIGNALS } from './security-content.signals';

/**
 * Feature 79 FR-007 (header context) - the one place a hand-built download
 * response sets its headers.
 *
 * - `Content-Disposition` is ALWAYS built by `attachmentDisposition()` (never
 *   an interpolated template), so a quote, `;`, CR/LF or a non-ASCII name can
 *   neither split the header nor flip the response to inline rendering.
 * - Every other dynamic value passes `validateHeaderValue()` and is REFUSED
 *   (never stripped/repaired) when it carries a control character.
 * - `nosniff` is set beside the disposition so a download is never sniffed
 *   into a renderable type.
 */
export interface DownloadHeaderTarget {
  setHeader(name: string, value: string | number | readonly string[]): unknown;
}

export interface DownloadHeaders {
  contentType: string;
  /** Display name; any script is kept in `filename*`, ASCII fallback added. */
  filename: string;
  contentLength?: number;
}

const logger = new Logger('DownloadHeaders');

function headerValueOrThrow(name: string, raw: string): string {
  const result = validateHeaderValue(raw);
  if (result.ok) return result.value;
  // Payload-free signal: the header NAME is server-chosen, the value is not
  // logged (it may echo hostile input).
  logger.warn(
    JSON.stringify({
      event: SECURITY_CONTENT_SIGNALS.headerPolicyFailed,
      header: name,
      reason: result.reason,
    }),
  );
  throw new DomainException(
    ErrorCode.INTERNAL_ERROR,
    'The download could not be prepared',
  );
}

/** Validate then set one dynamic header value (refuses control characters). */
export function setValidatedHeader(
  res: DownloadHeaderTarget,
  name: string,
  value: string,
): void {
  res.setHeader(name, headerValueOrThrow(name, value));
}

/** Set Content-Type, attachment Content-Disposition, nosniff and length. */
export function setDownloadHeaders(
  res: DownloadHeaderTarget,
  headers: DownloadHeaders,
): void {
  // Every value is validated before the first header is written, so a
  // refused download never leaves a partial header set on the response.
  const contentType = headerValueOrThrow('Content-Type', headers.contentType);
  const disposition = headerValueOrThrow(
    'Content-Disposition',
    attachmentDisposition(headers.filename),
  );
  if (
    headers.contentLength !== undefined &&
    (!Number.isSafeInteger(headers.contentLength) || headers.contentLength < 0)
  ) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      'The download could not be prepared',
    );
  }
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', disposition);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (headers.contentLength !== undefined) {
    res.setHeader('Content-Length', headers.contentLength);
  }
}
