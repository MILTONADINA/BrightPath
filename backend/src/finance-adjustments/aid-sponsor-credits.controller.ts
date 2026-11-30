import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  FinanceAdjustmentsOperation,
  type FinanceAdjustmentsPrincipal,
} from './finance-adjustments-admission.guard';
import { FinanceAdjustmentsActor } from './finance-adjustments-principal.decorator';
import { FinanceAdjustmentsControllerDocs } from './finance-adjustments-swagger.helper';
import { AidSponsorCreditsService } from './aid-sponsor-credits.service';
import {
  FinanceAdjustmentsSponsorCreditPageDto,
  FinanceAdjustmentsSponsorCreditQueryDto,
} from './dto/finance-adjustments-sponsor-credit.dto';

/** The sponsor-facing minimum disclosure of funded credits (dark). */
@ApiTags('Aid')
@FinanceAdjustmentsControllerDocs()
@Controller('aid')
export class AidSponsorCreditsController {
  constructor(private readonly credits: AidSponsorCreditsService) {}

  @Get('sponsor-credits')
  @FinanceAdjustmentsOperation('aid.credit.sponsor_read')
  @ApiOperation({
    summary:
      'A sponsor reads only the minimum disclosure of the credits it funds',
  })
  @ProjectedResponse(FinanceAdjustmentsSponsorCreditPageDto)
  list(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Query() query: FinanceAdjustmentsSponsorCreditQueryDto,
  ) {
    return this.credits.list(p, query);
  }
}
