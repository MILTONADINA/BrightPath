/**
 * FR-014 (BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001): substituting the account,
 * environment or leaf, or racing revocation before activation, leaves only the
 * reviewed binding effective; payment initiation is bound to the exact
 * verified merchant and school and denied for a group label, another
 * leaf/account or a revoked binding; existing indeterminate effects keep their
 * original merchant identity. Not yet run.
 */
import { overrideInstitutionAuthorityForTest } from './organization-authority.spec-fixture';
import { INSTITUTION_AUTHORITY_OPERATIONS as OPS } from '../common/capabilities/institution-model-authority.capabilities';
import { OrganizationMerchantBindingsService } from './organization-merchant-bindings.service';
import {
  assertPaymentInitiationBinding,
  reconciliationMerchantIdentity,
} from './organization-merchant-binding.helper';
import {
  GROUP_ROOT,
  LEAF_A,
  LEAF_B,
  TENANT,
  createAuthorityPrisma,
  grantRole,
  statusOf,
} from './organization-authority.spec-fixture';

const MAKER = '50000000-0000-4000-8000-000000000001';
const APPROVER = '50000000-0000-4000-8000-000000000002';
const OP = 'sandbox.collect';
const maker = { tenantId: TENANT, userId: MAKER, secondFactorVerified: true };
const approver = {
  tenantId: TENANT,
  userId: APPROVER,
  secondFactorVerified: true,
};
let seq = 0;
const uuid = () => `50000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

function setup() {
  const restore = overrideInstitutionAuthorityForTest(
    {
      [OPS.MERCHANT_BINDING_PROPOSE]: ['bursar'],
      [OPS.MERCHANT_BINDING_APPROVE]: ['principal'],
      [OPS.MERCHANT_BINDING_REVOKE]: ['principal'],
    },
    [OP],
  );
  const prisma = createAuthorityPrisma();
  grantRole(prisma, MAKER, LEAF_A, 'bursar');
  grantRole(prisma, APPROVER, LEAF_A, 'principal');
  return {
    restore,
    prisma,
    service: new OrganizationMerchantBindingsService(prisma),
  };
}

const propose = (
  account = 'acct-11112222',
  environment: 'sandbox' | 'production' = 'sandbox',
) => ({
  organization_id: LEAF_A,
  intent_id: uuid(),
  provider_operation_id: OP,
  environment,
  merchant_owner_ref: 'owner-001',
  merchant_account_ref: account,
});
const approval = (digest: string) => ({
  organization_id: LEAF_A,
  intent_id: uuid(),
  reviewed_digest: digest,
  owner_verified: true,
  owner_verification_ref: 'kyc-1',
});
const initiation = (
  bindingId: string,
  extra: Record<string, unknown> = {},
) => ({
  tenantId: TENANT,
  organizationId: LEAF_A,
  bindingId,
  providerOperationId: OP,
  environment: 'sandbox',
  merchantAccountRef: 'acct-11112222',
  ...extra,
});

describe('FR-014 only the reviewed merchant binding is effective', () => {
  let restore: (() => void) | undefined;
  afterEach(() => restore?.());

  it('refuses approval of a digest other than the reviewed proposal (substitution)', async () => {
    const ctx = setup();
    restore = ctx.restore;
    const reviewed = await ctx.service.propose(maker, propose());
    const substitute = await ctx.service.propose(
      maker,
      propose('acct-99998888', 'production'),
    );
    const res = await statusOf(
      ctx.service.approve(
        approver,
        substitute.id,
        approval(reviewed.binding_digest),
      ),
    );
    expect(res).toEqual({ status: 409, code: 'MERCHANT.BINDING.SUBSTITUTED' });
  });

  it('refuses a proposal whose stored identity no longer matches its digest', async () => {
    const ctx = setup();
    restore = ctx.restore;
    const proposed = await ctx.service.propose(maker, propose());
    ctx.prisma.merchant_bindings.rows[0].organization_id = LEAF_A;
    ctx.prisma.merchant_bindings.rows[0].merchant_account_ref = 'acct-swapped';
    expect(
      (
        await statusOf(
          ctx.service.approve(
            approver,
            proposed.id,
            approval(proposed.binding_digest),
          ),
        )
      ).status,
    ).toBe(409);
  });

  it('a revocation raced before activation wins: approval then conflicts and nothing activates', async () => {
    const ctx = setup();
    restore = ctx.restore;
    const proposed = await ctx.service.propose(maker, propose());
    await ctx.service.revoke(approver, proposed.id, {
      organization_id: LEAF_A,
      intent_id: uuid(),
      reason: 'wrong account',
    });
    expect(
      (
        await statusOf(
          ctx.service.approve(
            approver,
            proposed.id,
            approval(proposed.binding_digest),
          ),
        )
      ).status,
    ).toBe(409);
    expect(
      ctx.prisma.merchant_bindings.rows.filter(
        (r: any) => r.state === 'active',
      ),
    ).toHaveLength(0);
  });

  it('approving a newly reviewed binding supersedes the prior one: exactly one is active', async () => {
    const ctx = setup();
    restore = ctx.restore;
    const first = await ctx.service.propose(maker, propose());
    await ctx.service.approve(
      approver,
      first.id,
      approval(first.binding_digest),
    );
    const second = await ctx.service.propose(maker, propose('acct-33334444'));
    await ctx.service.approve(
      approver,
      second.id,
      approval(second.binding_digest),
    );
    const active = ctx.prisma.merchant_bindings.rows.filter(
      (r: any) => r.state === 'active',
    );
    expect(active.map((r: any) => r.id)).toEqual([second.id]);
  });

  it('payment initiation is bound to the exact verified merchant and school', async () => {
    const ctx = setup();
    restore = ctx.restore;
    const proposed = await ctx.service.propose(maker, propose());
    await ctx.service.approve(
      approver,
      proposed.id,
      approval(proposed.binding_digest),
    );
    const identity = await assertPaymentInitiationBinding(
      ctx.prisma,
      initiation(proposed.id),
    );
    expect(identity).toMatchObject({
      binding_id: proposed.id,
      organization_id: LEAF_A,
      merchant_account_ref: 'acct-11112222',
    });

    for (const substituted of [
      { organizationId: GROUP_ROOT },
      { organizationId: LEAF_B },
      { merchantAccountRef: 'acct-99998888' },
      { environment: 'production' },
      { providerOperationId: 'sandbox.refund' },
    ]) {
      const res = await statusOf(
        assertPaymentInitiationBinding(
          ctx.prisma,
          initiation(proposed.id, substituted),
        ),
      );
      expect(res).toEqual({
        status: 403,
        code: 'MERCHANT.BINDING.INITIATION_DENIED',
      });
    }
  });

  it('a revoked binding denies new initiation while an in-flight effect keeps its original identity', async () => {
    const ctx = setup();
    restore = ctx.restore;
    const proposed = await ctx.service.propose(maker, propose());
    await ctx.service.approve(
      approver,
      proposed.id,
      approval(proposed.binding_digest),
    );
    const original = await assertPaymentInitiationBinding(
      ctx.prisma,
      initiation(proposed.id),
    );
    await ctx.service.revoke(approver, proposed.id, {
      organization_id: LEAF_A,
      intent_id: uuid(),
      reason: 'closed account',
    });
    expect(
      (
        await statusOf(
          assertPaymentInitiationBinding(ctx.prisma, initiation(proposed.id)),
        )
      ).status,
    ).toBe(403);
    const reconciled = reconciliationMerchantIdentity(original);
    expect(reconciled).toEqual(original);
    expect(Object.isFrozen(reconciled)).toBe(true);
  });
});
