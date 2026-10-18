import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { AllowWithoutMfa } from '../auth/allow-without-mfa.decorator';
import { Public } from '../auth/public.decorator';
import { ServiceRoleBearerGuard } from '../common/guards/service-role-bearer.guard';
import {
  ApplyStripeFinancialEffectDto,
  ReconcileStripeSubscriptionDto,
  ReserveStripeSubscriptionDto,
} from './dto/stripe-settlement.dto';
import { StripeSettlementService } from './stripe-settlement.service';

/** Service-role-only atomic writers for Stripe Edge functions. */
@ApiExcludeController()
@Controller('internal/stripe')
@UseGuards(ServiceRoleBearerGuard)
export class StripeSettlementController {
  constructor(private readonly settlement: StripeSettlementService) {}

  @Post('reserve-subscription')
  @HttpCode(200)
  @Public()
  @AllowWithoutMfa()
  reserve(@Body() dto: ReserveStripeSubscriptionDto) {
    return this.settlement.reserveSubscription(dto);
  }

  @Post('reconcile-subscription')
  @HttpCode(200)
  @Public()
  @AllowWithoutMfa()
  reconcile(@Body() dto: ReconcileStripeSubscriptionDto) {
    return this.settlement.reconcileSubscription(dto);
  }

  @Post('apply-financial-effect')
  @HttpCode(200)
  @Public()
  @AllowWithoutMfa()
  applyFinancialEffect(@Body() dto: ApplyStripeFinancialEffectDto) {
    return this.settlement.applyFinancialEffect(dto);
  }
}
