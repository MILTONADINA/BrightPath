import { Module } from '@nestjs/common';
import { FinanceCollectionOperationContractGuard } from '../contracts/finance-collection-operation-contract.guard';
import { PrismaModule } from '../../prisma/prisma.module';
import { FinanceCollectionCapabilityGuard } from '../finance-collection-capability.guard';
import { FinanceCollectionCapabilityService } from '../finance-collection-capability.service';
import { ProviderAdapterRegistry } from './provider-adapter.registry';
import { ProviderAdmissionService } from './provider-admission.service';
import { PaymentProviderCallbackController } from './provider-callback.controller';
import { ProviderCallbackService } from './provider-callback.service';
import { ProviderIntentController } from './provider-intent.controller';
import { ProviderIntentService } from './provider-intent.service';
import { ProviderReconcileController } from './provider-reconcile.controller';
import { ProviderReconcileService } from './provider-reconcile.service';
import { ProviderSettlementService } from './provider-settlement.service';
import { FinanceCollectionApplicabilityGuard } from '../applicability/finance-collection-applicability.guard';

/**
 * feature-19 provider intents, evidence intake and settlement facts
 * (FR-011, FR-012, FR-023, FR-025, FR-026, FR-029). No adapter and no admission is
 * provided, so every provider path is denied. `ProviderSettlementService` is
 * exported for the ledger group's allocation path.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    ProviderIntentController,
    ProviderReconcileController,
    PaymentProviderCallbackController,
  ],
  providers: [
    FinanceCollectionOperationContractGuard,
    FinanceCollectionCapabilityService,
    FinanceCollectionCapabilityGuard,
    FinanceCollectionApplicabilityGuard,
    ProviderAdapterRegistry,
    ProviderAdmissionService,
    ProviderIntentService,
    ProviderCallbackService,
    ProviderReconcileService,
    ProviderSettlementService,
  ],
  exports: [ProviderSettlementService],
})
export class FinanceCollectionProviderModule {}
