/**
 * Feature 62 D3 anchors (features/feature-62-institution-model.md, Test
 * Coverage Map): BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001.
 *
 * Exercises OrganizationMerchantBindingsService (maker/checker binding of one
 * exact leaf, admitted provider operation and owner/account/environment) and
 * the payment-initiation guard in organization-merchant-binding.helper.ts.
 * No provider operation is admitted in production and every grant is empty
 * (OWNER-GRANT-001); the jest-only seam widens them here.
 * Written per the owner order of 2026-11-10; not yet run.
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
  assignment,
  createAuthorityPrisma,
  grantRole,
  statusOf,
} from './organization-authority.spec-fixture';

const MAKER = '92000000-0000-4000-8000-000000000001';
const APPROVER = '92000000-0000-4000-8000-000000000002';
const GROUP_ADMIN = '92000000-0000-4000-8000-000000000003';
const OP = 'sandbox.collect';
const maker = { tenantId: TENANT, userId: MAKER, secondFactorVerified: true };
const approver = {
  tenantId: TENANT,
  userId: APPROVER,
  secondFactorVerified: true,
};
let seq = 0;
const uuid = () => `92000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

function setup() {
  const prisma = createAuthorityPrisma();
  grantRole(prisma, MAKER, LEAF_A, 'bursar');
  grantRole(prisma, APPROVER, LEAF_A, 'principal');
  return { prisma, service: new OrganizationMerchantBindingsService(prisma) };
}

const propose = (extra: Record<string, unknown> = {}) =>
  ({
    organization_id: LEAF_A,
    intent_id: uuid(),
    provider_operation_id: OP,
    environment: 'sandbox',
    merchant_owner_ref: 'owner-001',
    merchant_account_ref: 'acct-11112222',
    ...extra,
  }) as any;
const approval = (digest: string, extra: Record<string, unknown> = {}) =>
  ({
    organization_id: LEAF_A,
    intent_id: uuid(),
    reviewed_digest: digest,
    owner_verified: true,
    owner_verification_ref: 'kyc-1',
    ...extra,
  }) as any;
const initiation = (bindingId: string, extra: Record<string, unknown> = {}) =>
  ({
    tenantId: TENANT,
    organizationId: LEAF_A,
    bindingId,
    providerOperationId: OP,
    environment: 'sandbox',
    merchantAccountRef: 'acct-11112222',
    ...extra,
  }) as any;

// Top-level cases so each jest full name equals its anchor title exactly.
let restore: (() => void) | undefined;
beforeEach(() => {
  restore = overrideInstitutionAuthorityForTest(
    {
      [OPS.MERCHANT_BINDING_PROPOSE]: ['bursar'],
      [OPS.MERCHANT_BINDING_APPROVE]: ['principal'],
      [OPS.MERCHANT_BINDING_REVOKE]: ['principal'],
      [OPS.MERCHANT_BINDING_READ]: ['principal'],
    },
    [OP],
  );
});
afterEach(() => restore?.());

it('BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001 BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-AC-001: Only the reviewed merchant binding becomes effective', async () => {
  const { prisma, service } = setup();

  // A group directory entry, a group-root role row or a staff assignment
  // creates no merchant authority.
  const groupAdmin = {
    tenantId: TENANT,
    userId: GROUP_ADMIN,
    secondFactorVerified: true,
  };
  grantRole(prisma, GROUP_ADMIN, GROUP_ROOT, 'bursar');
  grantRole(prisma, GROUP_ADMIN, null, 'bursar');
  prisma.staff.rows.push({
    id: 'g',
    tenant_id: TENANT,
    organization_id: GROUP_ROOT,
    user_id: GROUP_ADMIN,
  });
  assignment(prisma, {
    organization_id: LEAF_A,
    staff_user_id: GROUP_ADMIN,
    operation_id: OPS.COMMUNICATION_COMPOSE,
    effective_from: new Date('2026-01-01'),
  });
  expect((await statusOf(service.propose(groupAdmin, propose()))).status).toBe(
    403,
  );
  expect(
    (
      await statusOf(
        service.propose(groupAdmin, propose({ organization_id: GROUP_ROOT })),
      )
    ).status,
  ).toBe(404);

  const reviewed = await service.propose(maker, propose());
  expect(reviewed).toMatchObject({
    state: 'proposed',
    organization_id: LEAF_A,
  });

  // The maker cannot approve its own proposal.
  grantRole(prisma, MAKER, LEAF_A, 'principal');
  expect(
    await statusOf(
      service.approve(maker, reviewed.id, approval(reviewed.binding_digest)),
    ),
  ).toEqual({
    status: 403,
    code: 'MERCHANT.BINDING.SELF_APPROVAL',
  });

  // Substituting account, environment or leaf leaves the reviewed digest unmatched.
  const substitute = await service.propose(
    maker,
    propose({
      merchant_account_ref: 'acct-99998888',
      environment: 'production',
    }),
  );
  expect(
    await statusOf(
      service.approve(
        approver,
        substitute.id,
        approval(reviewed.binding_digest),
      ),
    ),
  ).toEqual({
    status: 409,
    code: 'MERCHANT.BINDING.SUBSTITUTED',
  });
  expect(
    prisma.merchant_bindings.rows.filter((r: any) => r.state === 'active'),
  ).toHaveLength(0);

  // A revocation raced before activation wins.
  await service.revoke(approver, substitute.id, {
    organization_id: LEAF_A,
    intent_id: uuid(),
    reason: 'wrong account',
  } as any);
  expect(
    (
      await statusOf(
        service.approve(
          approver,
          substitute.id,
          approval(substitute.binding_digest),
        ),
      )
    ).status,
  ).toBe(409);

  // The exact reviewed binding activates; a newer reviewed binding supersedes it.
  const active = await service.approve(
    approver,
    reviewed.id,
    approval(reviewed.binding_digest),
  );
  expect(active).toMatchObject({ state: 'active', approved_by: APPROVER });
  const next = await service.propose(
    maker,
    propose({ merchant_account_ref: 'acct-33334444' }),
  );
  await service.approve(approver, next.id, approval(next.binding_digest));
  const effective = prisma.merchant_bindings.rows.filter(
    (r: any) => r.state === 'active',
  );
  expect(effective.map((r: any) => r.id)).toEqual([next.id]);

  // Every write predicates tenant and leaf.
  for (const call of prisma.merchant_bindings.updateMany.mock.calls) {
    expect(call[0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: LEAF_A,
    });
  }
});

it('BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001 BP-BLUEPRINT-0501-FRESH013-AC-002: Payment initiation is bound to the exact verified merchant', async () => {
  const { prisma, service } = setup();
  const proposed = await service.propose(maker, propose());

  // Before approval nothing can be initiated against the proposal.
  expect(
    (
      await statusOf(
        assertPaymentInitiationBinding(prisma, initiation(proposed.id)),
      )
    ).status,
  ).toBe(403);

  await service.approve(
    approver,
    proposed.id,
    approval(proposed.binding_digest),
  );
  const identity = await assertPaymentInitiationBinding(
    prisma,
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
    { tenantId: '92000000-0000-4000-8000-0000000000ff' },
  ]) {
    expect(
      await statusOf(
        assertPaymentInitiationBinding(
          prisma,
          initiation(proposed.id, substituted),
        ),
      ),
    ).toEqual({
      status: 403,
      code: 'MERCHANT.BINDING.INITIATION_DENIED',
    });
  }

  // Revocation denies new initiation; an in-flight effect keeps its identity.
  await service.revoke(approver, proposed.id, {
    organization_id: LEAF_A,
    intent_id: uuid(),
    reason: 'closed account',
  } as any);
  expect(
    (
      await statusOf(
        assertPaymentInitiationBinding(prisma, initiation(proposed.id)),
      )
    ).status,
  ).toBe(403);
  const reconciled = reconciliationMerchantIdentity(identity);
  expect(reconciled).toEqual(identity);
  expect(Object.isFrozen(reconciled)).toBe(true);
});
