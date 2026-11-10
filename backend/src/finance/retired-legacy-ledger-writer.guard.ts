import {
  applyDecorators,
  CanActivate,
  HttpException,
  HttpStatus,
  Injectable,
  UseGuards,
} from '@nestjs/common';
import { ApiGoneResponse } from '@nestjs/swagger';

/** Typed code clients receive when a retired school-fee money writer is called. */
export const LEGACY_LEDGER_WRITER_RETIRED = 'FINANCE_LEGACY_WRITER_RETIRED';

/**
 * FR-028: in V1 the ledger operations are the only write contract for school-fee
 * money. Each legacy writer keeps its code and tests, but the route refuses before
 * the handler runs, so no second path writes payments, balances, refunds or plans.
 */
@Injectable()
export class RetiredLegacyLedgerWriterGuard implements CanActivate {
  canActivate(): boolean {
    throw new HttpException(
      {
        statusCode: HttpStatus.GONE,
        code: LEGACY_LEDGER_WRITER_RETIRED,
        message:
          'This money writer is retired. Use the ledger operation that replaces it.',
      },
      HttpStatus.GONE,
    );
  }
}

/** Marks a legacy money writer as retired: it answers 410 with a typed code. */
export function RetiredLegacyLedgerWriter() {
  return applyDecorators(
    UseGuards(RetiredLegacyLedgerWriterGuard),
    ApiGoneResponse({
      description:
        'Retired: the ledger operation that replaces this writer is the only write path (FR-028).',
    }),
  );
}
