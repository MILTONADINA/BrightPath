import { FinanceFeeChoiceController } from './choices/finance-fee-choice.controller';
import 'reflect-metadata';
import { FinanceCollectionModule } from './finance-collection.module';
import { FinanceLedgerModule } from './ledger/finance-ledger.module';
import { FinanceCollectionProviderModule } from './provider/finance-collection-provider.module';
import { FinanceWaiverController } from './finance-waiver.controller';
import { FinanceDisputeController } from './finance-dispute.controller';
import { FinanceFeeItemController } from './fee-policy/finance-fee-item.controller';
import { FinanceObligationBatchController } from './obligations/finance-obligation-batch.controller';
import { FinanceDuePolicyController } from './due-policy/finance-due-policy.controller';
import { FinanceCollectionCapabilityService } from './finance-collection-capability.service';
import { FinanceCollectionCapabilityGuard } from './finance-collection-capability.guard';
import { FinanceCollectionApplicabilityGuard } from './applicability/finance-collection-applicability.guard';
import { ProviderSettlementService } from './provider/provider-settlement.service';
import { ProviderIntentController } from './provider/provider-intent.controller';
import { ProviderReconcileController } from './provider/provider-reconcile.controller';

const meta = (key: string, mod: object): unknown[] =>
  Reflect.getMetadata(key, mod) ?? [];

describe('finance collection module wiring', () => {
  it('FinanceCollectionModule registers its controllers and exports only the capability seams', () => {
    expect(meta('controllers', FinanceCollectionModule)).toEqual([
      FinanceWaiverController,
      FinanceDisputeController,
      FinanceFeeItemController,
      FinanceFeeChoiceController,
      FinanceObligationBatchController,
      FinanceDuePolicyController,
    ]);
    expect(meta('exports', FinanceCollectionModule)).toEqual([
      FinanceCollectionCapabilityService,
      FinanceCollectionCapabilityGuard,
      FinanceCollectionApplicabilityGuard,
    ]);
    const providers = meta('providers', FinanceCollectionModule);
    for (const exported of meta('exports', FinanceCollectionModule)) {
      expect(providers).toContain(exported);
    }
  });

  it('FinanceLedgerModule exposes four ledger controllers and the reversal verifier', () => {
    expect(meta('controllers', FinanceLedgerModule)).toHaveLength(4);
    const exported = meta('exports', FinanceLedgerModule);
    expect(exported).toHaveLength(1);
    const binding = (
      meta('providers', FinanceLedgerModule) as Array<{
        provide?: unknown;
        useClass?: { name: string };
      }>
    ).find((p) => p?.provide === exported[0]);
    expect(binding?.useClass?.name).toBe(
      'DenyAllProviderReversalEvidenceVerifier',
    );
  });

  it('FinanceCollectionProviderModule exports settlement and registers provider controllers', () => {
    const controllers = meta('controllers', FinanceCollectionProviderModule);
    expect(controllers).toContain(ProviderIntentController);
    expect(controllers).toContain(ProviderReconcileController);
    expect(controllers).toHaveLength(3);
    expect(meta('exports', FinanceCollectionProviderModule)).toEqual([
      ProviderSettlementService,
    ]);
  });
});
