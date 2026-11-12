import { Module } from '@nestjs/common';
import { FinanceCollectionOperationContractGuard } from '../contracts/finance-collection-operation-contract.guard';
import { PrismaModule } from '../../prisma/prisma.module';
import { FinanceCollectionCapabilityGuard } from '../finance-collection-capability.guard';
import { FinanceCollectionCapabilityService } from '../finance-collection-capability.service';
import { FinanceLedgerAllocationController } from './ledger-allocation.controller';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import { FinanceLedgerCreditController } from './ledger-credit.controller';
import { FinanceLedgerCreditService } from './ledger-credit.service';
import {
  DenyAllProviderReversalEvidenceVerifier,
  ProviderReversalEvidenceVerifier,
} from './ledger-provider-reversal.seam';
import { FinanceLedgerReadModelController } from './ledger-read-model.controller';
import { FinanceLedgerReadModelService } from './ledger-read-model.service';
import { FinanceLedgerReversalController } from './ledger-reversal.controller';
import { FinanceLedgerReversalService } from './ledger-reversal.service';
import { FinanceCollectionApplicabilityGuard } from '../applicability/finance-collection-applicability.guard';

/**
 * feature-19 exact-money ledger: settlements, explicit allocations, credits
 * and reversals (FR-010, FR-018, FR-022, FR-028). Every route is behind the
 * deny-by-default FinanceCollectionCapabilityGuard.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    FinanceLedgerAllocationController,
    FinanceLedgerCreditController,
    FinanceLedgerReversalController,
    FinanceLedgerReadModelController,
  ],
  providers: [
    FinanceCollectionOperationContractGuard,
    FinanceCollectionCapabilityService,
    FinanceCollectionCapabilityGuard,
    FinanceCollectionApplicabilityGuard,
    FinanceLedgerAllocationService,
    FinanceLedgerCreditService,
    FinanceLedgerReversalService,
    FinanceLedgerReadModelService,
    {
      provide: ProviderReversalEvidenceVerifier,
      useClass: DenyAllProviderReversalEvidenceVerifier,
    },
  ],
  exports: [ProviderReversalEvidenceVerifier],
})
export class FinanceLedgerModule {}
