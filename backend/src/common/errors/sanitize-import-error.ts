import { Logger } from '@nestjs/common';
import { DomainException } from './domain.exception';
import { mapPrismaError } from '../filters/prisma-error.mapper';

/**
 * Produce a client-safe per-row message for a bulk-import failure.
 *
 * Raw Prisma errors leak internal detail — the failing SQL, table/column and
 * constraint names, and even other tenants' values — so they must NEVER be
 * returned to the importing client. This logs the raw error server-side (for
 * diagnostics/Sentry) and returns only a generic or friendly-mapped message:
 *  - DomainException: our own validation text is authored to be safe → surfaced.
 *  - Known client-fault Prisma codes (P2002/P2003/…): mapped to a friendly line.
 *  - Anything else: a generic "Row N could not be imported" — no raw detail.
 */
export function sanitizeImportError(
  logger: Logger,
  err: unknown,
  row: number,
): string {
  logger.error(
    `Bulk-import row ${row} failed: ${
      err instanceof Error ? err.message : String(err)
    }`,
    err instanceof Error ? err.stack : undefined,
  );

  // Our own domain-validation messages are authored to be client-safe.
  if (err instanceof DomainException) {
    return err.message;
  }

  // Map known client-fault Prisma codes to a friendly, non-leaking message.
  const mapped = mapPrismaError(err);
  if (mapped) {
    return mapped.message;
  }

  // Unknown / server-fault: never echo the raw error text.
  return `Row ${row} could not be imported`;
}
