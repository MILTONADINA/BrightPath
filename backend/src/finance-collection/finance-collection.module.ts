import { Module } from '@nestjs/common';
import { FinanceCollectionOperationContractGuard } from './contracts/finance-collection-operation-contract.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { FinanceCollectionCapabilityGuard } from './finance-collection-capability.guard';
import { FinanceCollectionCapabilityService } from './finance-collection-capability.service';
import { FinanceFeeChoiceController } from './choices/finance-fee-choice.controller';
import { FinanceFeeChoiceService } from './choices/finance-fee-choice.service';
import { FinanceDisputeController } from './finance-dispute.controller';
import { FinanceDisputeService } from './finance-dispute.service';
import { FinanceWaiverController } from './finance-waiver.controller';
import { FinanceWaiverService } from './finance-waiver.service';
import { FinanceFeeItemController } from './fee-policy/finance-fee-item.controller';
import { FinanceFeeItemService } from './fee-policy/finance-fee-item.service';
import { FinanceObligationBatchController } from './obligations/finance-obligation-batch.controller';
import { FinanceObligationBatchService } from './obligations/finance-obligation-batch.service';
import { FinanceObligationPayerSource } from './obligations/finance-obligation-payer.helper';
import { FinanceDuePolicyController } from './due-policy/finance-due-policy.controller';
import { FinanceDuePolicyService } from './due-policy/finance-due-policy.service';
import { FinanceCollectionApplicabilityGuard } from './applicability/finance-collection-applicability.guard';

/** feature-19 finance collection: adjustments, fee items, obligation batches, due policies. */
@Module({
  imports: [PrismaModule],
  controllers: [
    FinanceWaiverController,
    FinanceDisputeController,
    FinanceFeeItemController,
    FinanceFeeChoiceController,
    FinanceObligationBatchController,
    FinanceDuePolicyController,
  ],
  providers: [
    FinanceCollectionOperationContractGuard,
    FinanceCollectionCapabilityService,
    FinanceCollectionCapabilityGuard,
    FinanceCollectionApplicabilityGuard,
    FinanceWaiverService,
    FinanceDisputeService,
    FinanceFeeItemService,
    FinanceFeeChoiceService,
    FinanceObligationBatchService,
    FinanceObligationPayerSource,
    FinanceDuePolicyService,
  ],
  exports: [
    FinanceCollectionCapabilityService,
    FinanceCollectionCapabilityGuard,
    FinanceCollectionApplicabilityGuard,
  ],
})
export class FinanceCollectionModule {}
