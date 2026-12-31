/** Each governed module mounts its own controller and provides no authority. */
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
import { SchoolRecordAuthorityModule } from './school-named-record-authority';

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

  // The school authority arrives by import; the platform operator has no binding.
  it.each([
    [ProviderCallbackAccountsModule, false],
    [EvidenceHoldsModule, true],
    [OperationCatalogueEntriesModule, false],
    [WebhookRetentionPoliciesModule, false],
    [JobRetentionPoliciesModule, false],
    [KcseResultsModule, true],
  ])('%p imports the school-named authority: %s', (module, school) => {
    const imports: unknown = Reflect.getMetadata('imports', module);
    expect(
      Array.isArray(imports) && imports.includes(SchoolRecordAuthorityModule),
    ).toBe(school);
  });
});
