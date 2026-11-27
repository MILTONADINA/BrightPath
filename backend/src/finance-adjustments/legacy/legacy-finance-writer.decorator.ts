import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiNotFoundResponse, ApiResponse } from '@nestjs/swagger';
import { LegacyFinanceWriterGuard } from './legacy-finance-writer.guard';

export const LEGACY_FINANCE_WRITER_KEY = 'legacyFinanceWriter';

/**
 * FR-028: marks a handler as an inventoried legacy school-fee money writer and
 * binds LegacyFinanceWriterGuard to it.
 *
 * Place it as the LAST decorator above the method (directly above the method
 * name). Decorators apply bottom-up and `UseGuards` appends, so the last line
 * registers this guard first among the method-level guards: a DISABLED route
 * answers the disabled response before any entitlement, relationship or
 * domain read in a later guard or the handler.
 */
export const LegacyFinanceWriterRoute = (liveSuccessStatus?: 200 | 201) =>
  applyDecorators(
    UseGuards(LegacyFinanceWriterGuard),
    SetMetadata(LEGACY_FINANCE_WRITER_KEY, true),
    ApiNotFoundResponse({
      description: 'RELEASE.OPERATION.DISABLED: this operation is not enabled',
    }),
    // A LIVE inventory writer still succeeds (the guard admits it), so its
    // 2xx stays published (rule 9; INV-CONTRACT-032). DISABLED writers pass
    // no status: they only ever answer the 404 above.
    ...(liveSuccessStatus
      ? [
          ApiResponse({
            status: liveSuccessStatus,
            description:
              'Recorded by the LIVE legacy writer (FR-028 inventory)',
          }),
        ]
      : []),
  );
