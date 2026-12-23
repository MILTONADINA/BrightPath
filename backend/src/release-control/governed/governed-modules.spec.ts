/** A governed module binds no authority; only school modules mount routes. */
import { ProviderCallbackAccountsModule } from '../../integrations/governed-callback-accounts.module';
import { EvidenceHoldsModule } from '../../files/usage/governed-evidence-holds.module';
import { OperationCatalogueEntriesModule } from '../governed-operation-catalogue.module';
import { WebhookRetentionPoliciesModule } from '../../queues/governed-webhook-retention.module';
import { JobRetentionPoliciesModule } from '../../queues/governed-job-retention.module';
import { KcseResultsModule } from '../../analytics/governed-kcse-results.module';
import {
  PLATFORM_OPERATOR_AUTHORITY,
  SCHOOL_RECORD_AUTHORITY,
} from './governed.ports';

const binds = (module: object) =>
  (Reflect.getMetadata('providers', module) as unknown[]).map(
    (p) => (p as { provide?: unknown }).provide,
  );

describe('governed record modules', () => {
  it.each([EvidenceHoldsModule, KcseResultsModule])(
    '%p has one controller and no authority binding',
    (module) => {
      expect(Reflect.getMetadata('controllers', module)).toHaveLength(1);
      expect(binds(module)).not.toContain(SCHOOL_RECORD_AUTHORITY);
    },
  );

  // Operator routes wait for an operator execution identity.
  it.each([
    ProviderCallbackAccountsModule,
    OperationCatalogueEntriesModule,
    WebhookRetentionPoliciesModule,
    JobRetentionPoliciesModule,
  ])('%p serves no route and binds no operator authority', (module) => {
    expect(Reflect.getMetadata('controllers', module) ?? []).toEqual([]);
    expect(binds(module)).not.toContain(PLATFORM_OPERATOR_AUTHORITY);
  });
});
