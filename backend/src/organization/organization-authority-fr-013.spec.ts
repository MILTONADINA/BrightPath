/**
 * FR-013 (BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001): a merchant
 * owner/account/environment is bound to one exact leaf and admitted provider
 * operation by an independently authorized transition; a group directory
 * entry, staff assignment or payment initiation never creates that authority
 * and no provider or banking ownership fact is assumed. Not yet run.
 */
import { overrideInstitutionAuthorityForTest } from './organization-authority.spec-fixture';
import { INSTITUTION_AUTHORITY_OPERATIONS as OPS } from '../common/capabilities/institution-model-authority.capabilities';
import { OrganizationMerchantBindingsService } from './organization-merchant-bindings.service';
import {
  GROUP_ROOT,
  LEAF_A,
  LEAF_B,
  TENANT,
  assignment,
  createAuthorityPrisma,
  grantRole,
  statusOf,
} from './organization-authority.spec-fixture';

const MAKER = '40000000-0000-4000-8000-000000000001';
const APPROVER = '40000000-0000-4000-8000-000000000002';
const GROUP_ADMIN = '40000000-0000-4000-8000-000000000003';
const OP = 'sandbox.collect';
const maker = { tenantId: TENANT, userId: MAKER, secondFactorVerified: true };
const approver = {
  tenantId: TENANT,
  userId: APPROVER,
  secondFactorVerified: true,
};

function setup(admitted: string[] = [OP]) {
  const restore = overrideInstitutionAuthorityForTest(
    {
      [OPS.MERCHANT_BINDING_PROPOSE]: ['bursar'],
      [OPS.MERCHANT_BINDING_APPROVE]: ['principal'],
      [OPS.MERCHANT_BINDING_READ]: ['principal'],
    },
    admitted,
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

const propose = (extra: Record<string, unknown> = {}) => ({
  organization_id: LEAF_A,
  intent_id: '40000000-0000-4000-8000-0000000000aa',
  provider_operation_id: OP,
  environment: 'sandbox' as const,
  merchant_owner_ref: 'owner-001',
  merchant_account_ref: 'acct-12345678',
  ...extra,
});
const approval = (digest: string, extra: Record<string, unknown> = {}) => ({
  organization_id: LEAF_A,
  intent_id: '40000000-0000-4000-8000-0000000000bb',
  reviewed_digest: digest,
  owner_verified: true,
  owner_verification_ref: 'kyc-evidence-1',
  ...extra,
});

describe('FR-013 merchant binding configuration', () => {
  let restore: (() => void) | undefined;
  afterEach(() => restore?.());

  it('binds one exact leaf and admitted operation only after a different principal approves', async () => {
    const ctx = setup();
    restore = ctx.restore;
    const proposed = await ctx.service.propose(maker, propose());
    expect(proposed).toMatchObject({
      state: 'proposed',
      organization_id: LEAF_A,
      merchant_account_ref: '****5678',
    });
    const active = await ctx.service.approve(
      approver,
      proposed.id,
      approval(proposed.binding_digest),
    );
    expect(active).toMatchObject({ state: 'active', approved_by: APPROVER });
    expect(ctx.prisma.audit_logs.rows.map((r: any) => r.action)).toEqual([
      'merchant.binding.proposed',
      'merchant.binding.configured',
    ]);
  });

  it('refuses self-approval by the maker (403)', async () => {
    const ctx = setup();
    restore = ctx.restore;
    grantRole(ctx.prisma, MAKER, LEAF_A, 'principal');
    const proposed = await ctx.service.propose(maker, propose());
    expect(
      await statusOf(
        ctx.service.approve(
          maker,
          proposed.id,
          approval(proposed.binding_digest),
        ),
      ),
    ).toEqual({
      status: 403,
      code: 'MERCHANT.BINDING.SELF_APPROVAL',
    });
  });

  it('answers 422 UNVERIFIED_OWNER when the approver attests no owner evidence', async () => {
    const ctx = setup();
    restore = ctx.restore;
    const proposed = await ctx.service.propose(maker, propose());
    const res = await statusOf(
      ctx.service.approve(
        approver,
        proposed.id,
        approval(proposed.binding_digest, { owner_verified: false }),
      ),
    );
    expect(res).toEqual({ status: 422, code: 'MERCHANT.OWNER.UNVERIFIED' });
  });

  it('refuses a provider operation that is not admitted (422)', async () => {
    const ctx = setup([]);
    restore = ctx.restore;
    expect(await statusOf(ctx.service.propose(maker, propose()))).toEqual({
      status: 422,
      code: 'MERCHANT.PROVIDER_OPERATION.NOT_ADMITTED',
    });
  });

  it('a group directory entry or a staff assignment creates no merchant authority', async () => {
    const ctx = setup();
    restore = ctx.restore;
    const groupAdmin = {
      tenantId: TENANT,
      userId: GROUP_ADMIN,
      secondFactorVerified: true,
    };
    grantRole(ctx.prisma, GROUP_ADMIN, GROUP_ROOT, 'bursar');
    grantRole(ctx.prisma, GROUP_ADMIN, null, 'bursar');
    ctx.prisma.staff.rows.push({
      id: 'g',
      tenant_id: TENANT,
      organization_id: GROUP_ROOT,
      user_id: GROUP_ADMIN,
    });
    assignment(ctx.prisma, {
      organization_id: LEAF_A,
      staff_user_id: GROUP_ADMIN,
      operation_id: OPS.COMMUNICATION_COMPOSE,
      effective_from: new Date('2026-01-01'),
    });
    expect(
      (await statusOf(ctx.service.propose(groupAdmin, propose()))).status,
    ).toBe(403);
    expect(
      (
        await statusOf(
          ctx.service.propose(
            groupAdmin,
            propose({ organization_id: GROUP_ROOT }),
          ),
        )
      ).status,
    ).toBe(404);
  });

  it('lists only bindings of leaves with an explicit read grant, references masked', async () => {
    const ctx = setup();
    restore = ctx.restore;
    await ctx.service.propose(maker, propose());
    ctx.prisma.merchant_bindings.rows.push({
      id: 'zz',
      tenant_id: TENANT,
      organization_id: LEAF_B,
      merchant_owner_ref: 'x',
      merchant_account_ref: 'y',
    });
    const page = await ctx.service.list(approver, {});
    expect(page.data).toHaveLength(1);
    expect(page.data[0]).toMatchObject({
      organization_id: LEAF_A,
      merchant_owner_ref: '****-001',
    });
    expect(page.meta.total).toBe(1);
  });
});
