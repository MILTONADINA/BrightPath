import { HttpException, Logger } from '@nestjs/common';
import { scrubLogText } from '../common/log-redaction.util';

/**
 * FR-013 (INV-SEC-005, INV-TRUTH-015): a boarding refusal is logged with its
 * HTTP status, its typed code and the route only. The line never carries the
 * learner, the bed, the reason, the review note or any other request content:
 * those are not parameters of this helper, so they cannot reach the log.
 */
const logger = new Logger('BoardingRefusal');

/** A refusal code is an upper-case token such as BED_TAKEN, never free text. */
const REFUSAL_CODE = /^[A-Z][A-Z_]{2,63}$/;

export function boardingRefusalCode(error: unknown): string | null {
  if (!(error instanceof HttpException)) return null;
  const body = error.getResponse();
  if (typeof body !== 'object' || body === null || !('code' in body)) {
    return null;
  }
  const code = (body as { code: unknown }).code;
  return typeof code === 'string' && REFUSAL_CODE.test(code) ? code : null;
}

/** Per-request refusal log: the route label is the template, never the URL. */
export function logBoardingRefusal(route: string, error: unknown): void {
  if (!(error instanceof HttpException)) return;
  const code = boardingRefusalCode(error) ?? 'none';
  logger.warn(
    scrubLogText(
      `boarding refusal status=${error.getStatus()} code=${code} route=${route}`,
    ),
  );
}
