import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FinancialController } from './financial.controller';
import { FinancialFeeStructuresController } from './financial-fee-structures.controller';
import { FinancialInvoicesController } from './financial-invoices.controller';
import { FinancialService } from './financial.service';
import { FinancialFeesService } from './financial-fees.service';
import { FinancialPaymentsService } from './financial-payments.service';
import { FinancialMpesaService } from './financial-mpesa.service';
import { FinancialMpesaStatusService } from './financial-mpesa-status.service';
import { PrismaModule } from '../prisma/prisma.module';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { MobileMoneyEntitlementGuard } from '../finance/mobile-money-entitlement.guard';
import { FinanceModule } from '../finance/finance.module';

@Module({
  imports: [PrismaModule, ConfigModule, EntitlementsModule, FinanceModule],
  providers: [
    FinancialService,
    FinancialFeesService,
    FinancialPaymentsService,
    FinancialMpesaService,
    FinancialMpesaStatusService,
    MobileMoneyEntitlementGuard,
  ],
  controllers: [
    FinancialController,
    FinancialFeeStructuresController,
    FinancialInvoicesController,
  ],
})
export class FinancialModule {}
