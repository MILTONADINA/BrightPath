/**
 * Feature 62 D4 anchors (features/feature-62-institution-model.md, Test
 * Coverage Map): BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001 through the routes
 * POST /organization/merchant-bindings, POST .../:id/approval,
 * POST .../:id/revocation and GET /organization/merchant-bindings, and the
 * DTOs that bound them. Written per the owner order of 2026-11-10; not yet run.
 */
import {
  overrideInstitutionAuthorityForTest,
  provenRequest,
} from './organization-authority.spec-fixture';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { INSTITUTION_AUTHORITY_OPERATIONS as OPS } from '../common/capabilities/institution-model-authority.capabilities';
import {
  InstitutionModelMerchantBindingApproveDto,
  InstitutionModelMerchantBindingProposeDto,
} from './dto/organization-authority.dto';
import { OrganizationMerchantBindingsController } from './organization-merchant-bindings.controller';
import { OrganizationMerchantBindingsService } from './organization-merchant-bindings.service';
import { assertPaymentInitiationBinding } from './organization-merchant-binding.helper';
import {
  GROUP_ROOT,
  LEAF_A,
  LEAF_B,
  TENANT,
  createAuthorityPrisma,
  grantRole,
  statusOf,
} from './organization-authority.spec-fixture';

const MAKER = '93000000-0000-4000-8000-000000000001';
const APPROVER = '93000000-0000-4000-8000-000000000002';
const OP = 'sandbox.collect';
const makerReq = provenRequest(MAKER) as any;
const approverReq = provenRequest(APPROVER) as any;
let seq = 0;
const uuid = () => `93000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

function setup() {
  const prisma = createAuthorityPrisma();
  grantRole(prisma, MAKER, LEAF_A, 'bursar');
  grantRole(prisma, APPROVER, LEAF_A, 'principal');
  const controller = new OrganizationMerchantBindingsController(
    new OrganizationMerchantBindingsService(prisma),
  );
  return { prisma, controller };
}

const proposeBody = (extra: Record<string, unknown> = {}) =>
  ({
    organization_id: LEAF_A,
    intent_id: uuid(),
    provider_operation_id: OP,
    environment: 'sandbox',
    merchant_owner_ref: 'owner-001',
    merchant_account_ref: 'acct-11112222',
    ...extra,
  }) as any;
const approvalBody = (digest: string) =>
  ({
    organization_id: LEAF_A,
    intent_id: uuid(),
    reviewed_digest: digest,
    owner_verified: true,
    owner_verification_ref: 'kyc-1',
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
  const { prisma, controller } = setup();
  const reviewed = await controller.propose(makerReq, proposeBody());
  const substitute = await controller.propose(
    makerReq,
    proposeBody({ merchant_account_ref: 'acct-99998888' }),
  );
  expect(
    await statusOf(
      controller.approve(
        approverReq,
        substitute.id,
        approvalBody(reviewed.binding_digest),
      ),
    ),
  ).toEqual({ status: 409, code: 'MERCHANT.BINDING.SUBSTITUTED' });

  // The maker cannot approve through the route either.
  expect(
    (
      await statusOf(
        controller.approve(
          makerReq,
          reviewed.id,
          approvalBody(reviewed.binding_digest),
        ),
      )
    ).status,
  ).toBe(403);

  const active = await controller.approve(
    approverReq,
    reviewed.id,
    approvalBody(reviewed.binding_digest),
  );
  expect(active).toMatchObject({ state: 'active', approved_by: APPROVER });
  expect(
    prisma.merchant_bindings.rows
      .filter((r: any) => r.state === 'active')
      .map((r: any) => r.id),
  ).toEqual([reviewed.id]);

  // The list shows only explicitly authorized leaves, references masked.
  prisma.merchant_bindings.rows.push({
    id: uuid(),
    tenant_id: TENANT,
    organization_id: LEAF_B,
    merchant_owner_ref: 'other-owner',
    merchant_account_ref: 'acct-55556666',
  });
  const page = await controller.list(approverReq, {} as any);
  expect(page.data.length).toBeGreaterThan(0);
  for (const item of page.data) {
    expect(item.organization_id).toBe(LEAF_A);
    expect(item.merchant_account_ref).not.toContain('1111');
  }

  // The DTOs bound the transition: an approval must name a 64-hex reviewed
  // digest, and a proposal names a closed environment and a leaf UUID.
  const badDigest = await validate(
    plainToInstance(InstitutionModelMerchantBindingApproveDto, {
      ...approvalBody('not-a-digest'),
    }),
  );
  expect(badDigest.map((e) => e.property)).toContain('reviewed_digest');
  const badEnvironment = await validate(
    plainToInstance(
      InstitutionModelMerchantBindingProposeDto,
      proposeBody({ environment: 'live' }),
    ),
  );
  expect(badEnvironment.map((e) => e.property)).toContain('environment');
  const groupLabel = await validate(
    plainToInstance(
      InstitutionModelMerchantBindingProposeDto,
      proposeBody({ organization_id: 'group-root' }),
    ),
  );
  expect(groupLabel.map((e) => e.property)).toContain('organization_id');
});

it('BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001 BP-BLUEPRINT-0501-FRESH013-AC-002: Payment initiation is bound to the exact verified merchant', async () => {
  const { prisma, controller } = setup();
  const proposed = await controller.propose(makerReq, proposeBody());
  await controller.approve(
    approverReq,
    proposed.id,
    approvalBody(proposed.binding_digest),
  );

  const request = (extra: Record<string, unknown> = {}) =>
    ({
      tenantId: TENANT,
      organizationId: LEAF_A,
      bindingId: proposed.id,
      providerOperationId: OP,
      environment: 'sandbox',
      merchantAccountRef: 'acct-11112222',
      ...extra,
    }) as any;
  await expect(
    assertPaymentInitiationBinding(prisma, request()),
  ).resolves.toMatchObject({
    binding_id: proposed.id,
    organization_id: LEAF_A,
  });
  for (const substituted of [
    { organizationId: GROUP_ROOT },
    { organizationId: LEAF_B },
    { merchantAccountRef: 'acct-99998888' },
  ]) {
    expect(
      await statusOf(
        assertPaymentInitiationBinding(prisma, request(substituted)),
      ),
    ).toEqual({
      status: 403,
      code: 'MERCHANT.BINDING.INITIATION_DENIED',
    });
  }

  await controller.revoke(approverReq, proposed.id, {
    organization_id: LEAF_A,
    intent_id: uuid(),
    reason: 'closed account',
  } as any);
  expect(
    (await statusOf(assertPaymentInitiationBinding(prisma, request()))).status,
  ).toBe(403);
});
