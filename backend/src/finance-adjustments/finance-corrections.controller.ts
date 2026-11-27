import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  FinanceAdjustmentsOperation,
  type FinanceAdjustmentsPrincipal,
} from './finance-adjustments-admission.guard';
import { FinanceAdjustmentsActor } from './finance-adjustments-principal.decorator';
import { FinanceAdjustmentsControllerDocs } from './finance-adjustments-swagger.helper';
import { FinanceCorrectionsReadService } from './finance-corrections-read.service';
import {
  FinanceAdjustmentsCorrectionDetailDto,
  FinanceAdjustmentsCorrectionListQueryDto,
  FinanceAdjustmentsCorrectionListResponseDto,
} from './dto/finance-adjustments-correction.dto';

/**
 * Feature 18 correction reads (FR-019, BP-FIN-CORRECTION-001): the approver
 * lists pending corrections and opens one prepared by someone else. Both
 * routes are read-only (idempotency NONE) and dark: the admission guard
 * answers 404 RELEASE.OPERATION.DISABLED until a release profile admits them.
 */
@ApiTags('Finance Adjustments')
@FinanceAdjustmentsControllerDocs()
@Controller('finance')
export class FinanceCorrectionsController {
  constructor(private readonly reads: FinanceCorrectionsReadService) {}

  @Get('corrections')
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @FinanceAdjustmentsOperation('finance.correction.list')
  @ApiOperation({
    summary:
      'List corrections in the caller school (keyset page, limit 1..100)',
  })
  @ApiOkResponse({ type: FinanceAdjustmentsCorrectionListResponseDto })
  list(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Query() query: FinanceAdjustmentsCorrectionListQueryDto,
  ): Promise<FinanceAdjustmentsCorrectionListResponseDto> {
    return this.reads.list(p, query);
  }

  @Get('corrections/:id')
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @FinanceAdjustmentsOperation('finance.correction.get')
  @ApiOperation({
    summary:
      'Read one correction in the caller school, with its source remaining value',
  })
  @ApiOkResponse({ type: FinanceAdjustmentsCorrectionDetailDto })
  get(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<FinanceAdjustmentsCorrectionDetailDto> {
    return this.reads.get(p, id);
  }
}
