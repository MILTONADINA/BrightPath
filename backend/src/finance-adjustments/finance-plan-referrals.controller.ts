import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  FinanceAdjustmentsOperation,
  type FinanceAdjustmentsPrincipal,
} from './finance-adjustments-admission.guard';
import { FinanceAdjustmentsActor } from './finance-adjustments-principal.decorator';
import {
  FinanceAdjustmentsControllerDocs,
  FinanceAdjustmentsMutationDocs,
} from './finance-adjustments-swagger.helper';
import { FinancePlanReferralsService } from './finance-plan-referrals.service';
import {
  FinanceAdjustmentsCreateReferralDto,
  FinanceAdjustmentsReferralDisclosureDto,
  FinanceAdjustmentsReferralResponseDto,
} from './dto/finance-adjustments-referral.dto';
import { FinanceAdjustmentsIntentOnlyDto } from './dto/finance-adjustments-policy.dto';

const Mutation = () => Throttle({ long: { limit: 20, ttl: 60_000 } });
const Uuid = () => new ParseUUIDPipe({ version: '4' });

/** Support or aid referrals from a payment-plan case, and their revocation (dark). */
@ApiTags('Finance Adjustments')
@FinanceAdjustmentsControllerDocs()
@Controller('finance')
export class FinancePlanReferralsController {
  constructor(private readonly referrals: FinancePlanReferralsService) {}

  @Post('plan-agreements/:id/referrals')
  @Mutation()
  @FinanceAdjustmentsOperation('finance.plan_referral.create')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({
    summary: 'Refer one payment-plan case to one recipient for support or aid',
  })
  @ProjectedResponse(FinanceAdjustmentsReferralResponseDto, { created: true })
  create(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', Uuid()) id: string,
    @Body() dto: FinanceAdjustmentsCreateReferralDto,
  ) {
    return this.referrals.create(p, id, dto);
  }

  @Post('plan-referrals/:id/revoke')
  @HttpCode(200)
  @Mutation()
  @FinanceAdjustmentsOperation('finance.plan_referral.revoke')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({
    summary: 'Revoke one referral; the recipient loses read at once',
  })
  @ProjectedResponse(FinanceAdjustmentsReferralResponseDto)
  revoke(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', Uuid()) id: string,
    @Body() dto: FinanceAdjustmentsIntentOnlyDto,
  ) {
    return this.referrals.revoke(p, id, dto);
  }

  @Get('plan-referrals/:id')
  @FinanceAdjustmentsOperation('finance.plan_referral.read')
  @ApiOperation({
    summary: 'The recipient reads the allowlisted minimum referral fields',
  })
  @ProjectedResponse(FinanceAdjustmentsReferralDisclosureDto)
  read(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', Uuid()) id: string,
  ) {
    return this.referrals.read(p, id);
  }
}
