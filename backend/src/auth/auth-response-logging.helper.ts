import type { Logger } from '@nestjs/common';

/**
 * Log a failed read by its constant label (never the payload) and rethrow it
 * unchanged, so an outage stays distinct from a successful not-found
 * (INV-TRUTH-001). Extracted to keep auth controllers under their line cap.
 */
export function rethrowLogged(
  logger: Pick<Logger, 'error'>,
  label: string,
): (error: unknown) => never {
  return (error: unknown) => {
    logger.error(label, (error as Error)?.message || error);
    throw error;
  };
}
