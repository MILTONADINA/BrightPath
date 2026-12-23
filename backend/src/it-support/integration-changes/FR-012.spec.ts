/**
 * FR-012 (BP-ICT-INTEGRATION-ADMIN-001, BP-ICT-INTEGRATION-ADMIN-AC-001): apply a
 * separately approved integration configuration change only under exact
 * provider/account and custody authority. Stale account/environment and
 * missing reviewer evidence refuse the configuration effect. Written, not run
 * (owner order 2026-11-10).
 */
import { AuditService } from '../../audit/audit.service';
import { ErrorCode } from '../../common/errors/error-codes';
import { createIctAdminFakePrisma } from '../services/ict-admin.fake-prisma';
import {
  ADMIN_A,
  ADMIN_B,
  OWNER,
  S1,
  S2,
  TENANT,
  codeOf,
  scopeFor,
  validationErrors,
} from '../services/ict-admin.test-support';
import { IctIntegrationApplyService } from './ict-integration-apply.service';
import {
  IctIntegrationChangeProposeDto,
  type IctIntegrationChangeReviewDto,
} from './ict-integration-changes.dto';
import { IctIntegrationChangesService } from './ict-integration-changes.service';
import {
  DisabledIctIntegrationProviderAdapter,
  type IctIntegrationProviderAdapter,
  SandboxIctIntegrationProviderAdapter,
} from './ict-integration-provider.adapter';

const SERVICE_ID = 'ffffffff-ffff-4fff-8fff-fffffffffff1';
let n = 0;
const intent = () => `dddddddd-dddd-4ddd-8ddd-${String(++n).padStart(12, '0')}`;

function given(
  adapter: IctIntegrationProviderAdapter = new DisabledIctIntegrationProviderAdapter(),
) {
  const fake = createIctAdminFakePrisma();
  fake.seed('ict_service_records', {
    id: SERVICE_ID,
    tenant_id: TENANT,
    organization_id: S1,
    name: 'Email',
    owner_id: OWNER,
    status: 'in_use',
    provider_account_ref: 'acct.email-1',
    environment: 'sandbox',
    separate_authority_dependencies: ['BP-INT-PROVIDER-001'],
    version: 1,
    created_at: new Date(),
    updated_at: new Date(),
  });
  const audit = new AuditService(fake.prisma as never);
  const changes = new IctIntegrationChangesService(fake.prisma as never, audit);
  const applier = new IctIntegrationApplyService(
    fake.prisma as never,
    audit,
    changes,
    adapter,
  );
  return { fake, changes, applier };
}

async function proposed(ctx: ReturnType<typeof given>) {
  return ctx.changes.propose(scopeFor('ict.integration.propose', ADMIN_A), {
    intent_id: intent(),
    service_id: SERVICE_ID,
    provider_account_ref: 'acct.email-1',
    environment: 'sandbox',
    configuration_ref: 'cfg.v2',
  });
}

const review = (
  version: number,
  overrides: Partial<IctIntegrationChangeReviewDto> = {},
): IctIntegrationChangeReviewDto => ({
  intent_id: intent(),
  version,
  decision: 'approve',
  provider_account_ref: 'acct.email-1',
  environment: 'sandbox',
  reviewer_evidence_ref: 'evidence.ticket-7',
  ...overrides,
});

describe('feature 20 BP-ICT-INTEGRATION-ADMIN-001 FR-012 integration configuration change under exact authority', () => {
  it('refuses a secret-shaped provider account or configuration in the proposal', () => {
    const base = {
      intent_id: intent(),
      service_id: SERVICE_ID,
      provider_account_ref: 'acct.1',
      environment: 'sandbox',
      configuration_ref: 'cfg.1',
    };
    expect(
      validationErrors(IctIntegrationChangeProposeDto, {
        ...base,
        configuration_ref: 'password=hunter2',
      }),
    ).toContain('configuration_ref');
    expect(
      validationErrors(IctIntegrationChangeProposeDto, {
        ...base,
        provider_account_ref: 'bearer.abc',
      }),
    ).toContain('provider_account_ref');
  });

  it('refuses review by the proposer (reviewer separation)', async () => {
    const ctx = given();
    const change = await proposed(ctx);
    expect(
      await codeOf(
        ctx.changes.review(
          scopeFor('ict.integration.review', ADMIN_A),
          change.id,
          review(change.version),
        ),
      ),
    ).toBe(ErrorCode.ICT_INTEGRATION_REVIEWER_REQUIRED);
  });

  it('refuses a review that saw a different account or environment as stale', async () => {
    const ctx = given();
    const change = await proposed(ctx);
    const reviewer = scopeFor('ict.integration.review', ADMIN_B);
    expect(
      await codeOf(
        ctx.changes.review(
          reviewer,
          change.id,
          review(change.version, { provider_account_ref: 'acct.email-9' }),
        ),
      ),
    ).toBe(ErrorCode.ICT_INTEGRATION_STALE_BINDING);
    expect(
      await codeOf(
        ctx.changes.review(
          reviewer,
          change.id,
          review(change.version, { environment: 'production' }),
        ),
      ),
    ).toBe(ErrorCode.ICT_INTEGRATION_STALE_BINDING);
  });

  it('refuses apply without an approving review (missing reviewer evidence)', async () => {
    const ctx = given();
    const change = await proposed(ctx);
    expect(
      await codeOf(
        ctx.applier.apply(
          scopeFor('ict.integration.apply', ADMIN_B),
          change.id,
          { intent_id: intent(), version: change.version },
        ),
      ),
    ).toBe(ErrorCode.ICT_INTEGRATION_REVIEWER_REQUIRED);
  });

  it('refuses apply as stale when the service account or environment changed after review', async () => {
    const ctx = given(new SandboxIctIntegrationProviderAdapter());
    const change = await proposed(ctx);
    const reviewed = await ctx.changes.review(
      scopeFor('ict.integration.review', ADMIN_B),
      change.id,
      review(change.version),
    );
    ctx.fake.rowsOf('ict_service_records')[0].provider_account_ref =
      'acct.email-2';
    expect(
      await codeOf(
        ctx.applier.apply(
          scopeFor('ict.integration.apply', ADMIN_B),
          change.id,
          { intent_id: intent(), version: reviewed.version },
        ),
      ),
    ).toBe(ErrorCode.ICT_INTEGRATION_STALE_BINDING);
    ctx.fake.rowsOf('ict_service_records')[0].provider_account_ref =
      'acct.email-1';
    ctx.fake.rowsOf('ict_service_records')[0].environment = 'production';
    expect(
      await codeOf(
        ctx.applier.apply(
          scopeFor('ict.integration.apply', ADMIN_B),
          change.id,
          { intent_id: intent(), version: reviewed.version },
        ),
      ),
    ).toBe(ErrorCode.ICT_INTEGRATION_STALE_BINDING);
    expect(ctx.fake.rowsOf('ict_integration_changes')[0].state).toBe(
      'approved',
    );
  });

  it('with the bound (disabled) adapter, a fully approved apply has no effect: state, audit and intents roll back', async () => {
    const ctx = given();
    const change = await proposed(ctx);
    const reviewed = await ctx.changes.review(
      scopeFor('ict.integration.review', ADMIN_B),
      change.id,
      review(change.version),
    );
    const auditBefore = ctx.fake.rowsOf('audit_logs').length;
    const intentsBefore = ctx.fake.rowsOf('ict_admin_intents').length;
    expect(
      await codeOf(
        ctx.applier.apply(
          scopeFor('ict.integration.apply', ADMIN_B),
          change.id,
          { intent_id: intent(), version: reviewed.version },
        ),
      ),
    ).toBe(ErrorCode.ICT_INTEGRATION_EFFECT_DISABLED);
    const row = ctx.fake.rowsOf('ict_integration_changes')[0];
    expect(row).toMatchObject({
      state: 'approved',
      applied_by: null,
      provider_receipt_ref: null,
    });
    expect(ctx.fake.rowsOf('audit_logs')).toHaveLength(auditBefore);
    expect(ctx.fake.rowsOf('ict_admin_intents')).toHaveLength(intentsBefore);
  });

  it('with a sandbox adapter, an exact apply happens once and a replay returns the first outcome', async () => {
    const adapter = new SandboxIctIntegrationProviderAdapter();
    const ctx = given(adapter);
    const change = await proposed(ctx);
    const reviewed = await ctx.changes.review(
      scopeFor('ict.integration.review', ADMIN_B),
      change.id,
      review(change.version),
    );
    const body = { intent_id: intent(), version: reviewed.version };
    const update = jest.spyOn(
      ctx.fake.prisma.ict_integration_changes,
      'update',
    );
    const applied = await ctx.applier.apply(
      scopeFor('ict.integration.apply', ADMIN_B),
      change.id,
      body,
    );
    const replay = await ctx.applier.apply(
      scopeFor('ict.integration.apply', ADMIN_B),
      change.id,
      body,
    );
    expect(applied).toMatchObject({
      state: 'applied',
      applied_by: ADMIN_B,
      provider_receipt_ref: `sandbox:${change.id}`,
    });
    expect(replay.id).toBe(applied.id);
    // The receipt write carries the tenant and school predicates itself
    // (INV-TENANCY-001), not only the scoped lookup before it.
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: change.id, tenant_id: TENANT, organization_id: S1 },
      }),
    );
    expect(adapter.received).toHaveLength(1);
    expect(adapter.received[0]).toEqual({
      tenantId: TENANT,
      organizationId: S1,
      changeId: change.id,
      providerAccountRef: 'acct.email-1',
      environment: 'sandbox',
      configurationRef: 'cfg.v2',
    });
    const steps = ctx.fake
      .rowsOf('audit_logs')
      .map((a) => (a.changes as { step: string }).step);
    expect(steps).toEqual(['propose', 'review', 'apply']);
  });

  it('answers the uniform not-found for a sibling-leaf change on review and apply', async () => {
    const ctx = given();
    const change = await proposed(ctx);
    expect(
      await codeOf(
        ctx.changes.review(
          scopeFor('ict.integration.review', ADMIN_B, [S2]),
          change.id,
          review(change.version),
        ),
      ),
    ).toBe(ErrorCode.ICT_RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        ctx.applier.apply(
          scopeFor('ict.integration.apply', ADMIN_B, [S2]),
          change.id,
          { intent_id: intent(), version: 1 },
        ),
      ),
    ).toBe(ErrorCode.ICT_RESOURCE_NOT_FOUND);
  });
});
