import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  derivedRowRefusal,
  isDerivedRowGuardRefusal,
} from '../academic-derived-row.helper';

export interface MappedPrismaError {
  status: HttpStatus;
  code: string;
  /** Client-safe message — NEVER the raw Prisma message (it leaks the failing
   *  query, column names and tenant_id). */
  message: string;
}

/**
 * Translate a Prisma error into a clean 4xx envelope for the INPUT/CONSTRAINT
 * class only. The global HttpExceptionFilter has historically had no Prisma
 * branch, so a raw PrismaClientKnownRequestError (P2002 unique, P2023 malformed
 * uuid, P2000 value-too-long, …) fell through to a generic HTTP 500 — an opaque
 * server error for what is really a bad-request/conflict. This maps the known
 * client-fault codes to the right status.
 *
 * Returns `null` for anything that is NOT a client-fault Prisma error (genuine
 * server problems like connection/pool/timeout, or a non-Prisma error) so the
 * caller leaves it at 500 and Sentry still alerts.
 */
export function mapPrismaError(exception: unknown): MappedPrismaError | null {
  if (exception instanceof Prisma.PrismaClientValidationError) {
    // e.g. an Invalid Date object or a wrong-typed value handed to a query —
    // a malformed request, not a server fault.
    return {
      status: HttpStatus.BAD_REQUEST,
      code: 'BAD_REQUEST',
      message: 'The request contains invalid data.',
    };
  }

  // The database's derived-row write guard refused a writer that did not.
  if (isDerivedRowGuardRefusal(exception)) {
    const refusal = derivedRowRefusal();
    return {
      status: refusal.getStatus(),
      code: refusal.code,
      message: refusal.message,
    };
  }

  if (!(exception instanceof Prisma.PrismaClientKnownRequestError)) {
    return null;
  }

  switch (exception.code) {
    case 'P2002': // unique constraint violation
      return {
        status: HttpStatus.CONFLICT,
        code: 'CONFLICT',
        message: 'A record with these details already exists.',
      };
    case 'P2003': // foreign-key constraint violation
      return {
        status: HttpStatus.CONFLICT,
        code: 'CONFLICT',
        message:
          'This record references data that is missing or is still in use.',
      };
    case 'P2025': // required record not found (update/delete on absent row)
      return {
        status: HttpStatus.NOT_FOUND,
        code: 'NOT_FOUND',
        message: 'The requested record was not found.',
      };
    case 'P2000': // value too long for the column (Postgres 22001)
      return {
        status: HttpStatus.BAD_REQUEST,
        code: 'BAD_REQUEST',
        message: 'A provided value is too long.',
      };
    case 'P2020': // numeric value out of range (Postgres 22003)
      // INV-CONTRACT-007 / INV-VERIFY-013: DTO bounds are the field-specific
      // defence; residual/aliased overflows are still client faults, not 500s.
      return {
        status: HttpStatus.BAD_REQUEST,
        code: 'BAD_REQUEST',
        message: 'A provided value is out of range.',
      };
    case 'P2023': // inconsistent column data — e.g. malformed UUID (22P02)
    case 'P2005': // invalid value for the field's type
    case 'P2006': // provided value not valid for the field
    case 'P2007': // data validation error
    case 'P2019': // input error
      return {
        status: HttpStatus.BAD_REQUEST,
        code: 'BAD_REQUEST',
        message: 'The request contains an invalid value.',
      };
    default:
      // Connection/pool/timeout/transaction codes (P1xxx, P2024, P2028, P2034,
      // …) are genuine server faults — leave them at 500 so they alert.
      return null;
  }
}
