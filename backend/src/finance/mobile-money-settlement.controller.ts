import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator';
import { AllowWithoutMfa } from '../auth/allow-without-mfa.decorator';
import { ServiceRoleBearerGuard } from '../common/guards/service-role-bearer.guard';
import { InboundProviderCallbackSeparationGuard } from '../integrations/inbound-provider-callback-separation.guard';
import { MobileMoneySettlementDto } from './dto/mobile-money-settlement.dto';
import { MobileMoneySettlementService } from './mobile-money-settlement.service';

/** Canonical atomic ledger writer for authenticated provider Edge callbacks. */
@ApiExcludeController()
@Controller('internal/mobile-money')
@UseGuards(InboundProviderCallbackSeparationGuard, ServiceRoleBearerGuard)
export class MobileMoneySettlementController {
  constructor(private readonly settlement: MobileMoneySettlementService) {}

  @Post('settle')
  @HttpCode(200)
  @Public()
  @AllowWithoutMfa()
  settle(@Body() dto: MobileMoneySettlementDto) {
    return this.settlement.settle(dto);
  }
}
