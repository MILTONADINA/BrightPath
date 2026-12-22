/** Each governed module mounts its own controller and binds no authority. */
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

describe('governed record modules', () => {
  it.each([
    ProviderCallbackAccountsModule,
    EvidenceHoldsModule,
    OperationCatalogueEntriesModule,
    WebhookRetentionPoliciesModule,
    JobRetentionPoliciesModule,
    KcseResultsModule,
  ])('%p has one controller and no authority binding', (module) => {
    expect(Reflect.getMetadata('controllers', module)).toHaveLength(1);
    const providers = Reflect.getMetadata('providers', module) as unknown[];
    const bound = providers.map((p) => (p as { provide?: unknown }).provide);
    expect(bound).not.toContain(PLATFORM_OPERATOR_AUTHORITY);
    expect(bound).not.toContain(SCHOOL_RECORD_AUTHORITY);
  });
});
