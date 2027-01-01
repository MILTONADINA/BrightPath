import { overrideInstitutionAuthorityForTest } from './organization-authority.spec-fixture';
import { INSTITUTION_AUTHORITY_OPERATIONS as OPS } from '../common/capabilities/institution-model-authority.capabilities';
import { OrganizationMerchantBindingsService } from './organization-merchant-bindings.service';
import {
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
const maker = { tenantId: TENANT, userId: MAKER, secondFactorVerified: true };
const approver = {
  tenantId: TENANT,
  userId: APPROVER,
  secondFactorVerified: true,
};
let seq = 0;
const uuid = () => `93000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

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
const revocation = (extra: Record<string, unknown> = {}) =>
  ({
    organization_id: LEAF_A,
    intent_id: uuid(),
    reason: 'closed',
    ...extra,
  }) as any;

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

describe('OrganizationMerchantBindingsService branches', () => {
  it('refuses a provider operation that is not admitted', async () => {
    const { service } = setup();
    expect(
      await statusOf(
        service.propose(
          maker,
          propose({ provider_operation_id: 'sandbox.unknown' }),
        ),
      ),
    ).toMatchObject({
      status: expect.any(Number),
      code: 'MERCHANT.PROVIDER_OPERATION.NOT_ADMITTED',
    });
  });

  it('replays a proposal with the same intent and refuses the same intent for a different request', async () => {
    const { prisma, service } = setup();
    const dto = propose();
    const first = await service.propose(maker, dto);
    const again = await service.propose(maker, dto);
    expect(again.id).toBe(first.id);
    expect(prisma.merchant_bindings.rows).toHaveLength(1);
    expect(
      await statusOf(
        service.propose(maker, {
          ...dto,
          merchant_account_ref: 'acct-other-1',
        }),
      ),
    ).toMatchObject({
      code: 'INSTITUTION_AUTHORITY.INTENT.CONFLICT',
    });
  });

  it('approval is idempotent for the same intent, and a second approval of an active binding is not a proposal', async () => {
    const { service } = setup();
    const p = await service.propose(maker, propose());
    const dto = approval(p.binding_digest);
    const active = await service.approve(approver, p.id, dto);
    const replay = await service.approve(approver, p.id, dto);
    expect(replay).toEqual(active);
    expect(
      await statusOf(
        service.approve(approver, p.id, approval(p.binding_digest)),
      ),
    ).toMatchObject({
      code: 'MERCHANT.BINDING.NOT_PROPOSED',
    });
  });

  it('requires owner verification evidence to activate', async () => {
    const { prisma, service } = setup();
    const p = await service.propose(maker, propose());
    for (const extra of [
      { owner_verified: false },
      { owner_verification_ref: '' },
    ]) {
      expect(
        await statusOf(
          service.approve(approver, p.id, approval(p.binding_digest, extra)),
        ),
      ).toMatchObject({
        code: 'MERCHANT.OWNER.UNVERIFIED',
      });
    }
    expect(
      prisma.merchant_bindings.rows.filter((r: any) => r.state === 'active'),
    ).toHaveLength(0);
  });

  it('answers not-found for a binding outside the leaf', async () => {
    const { service } = setup();
    const p = await service.propose(maker, propose());
    expect(
      (
        await statusOf(
          service.approve(approver, uuid(), approval(p.binding_digest)),
        )
      ).status,
    ).toBe(404);
  });

  it('revoke is idempotent per intent, and a different intent on a revoked binding conflicts', async () => {
    const { service } = setup();
    const p = await service.propose(maker, propose());
    const dto = revocation();
    const revoked = await service.revoke(approver, p.id, dto);
    expect(revoked).toMatchObject({ state: 'revoked' });
    expect(await service.revoke(approver, p.id, dto)).toEqual(revoked);
    expect(
      await statusOf(service.revoke(approver, p.id, revocation())),
    ).toMatchObject({
      code: 'MERCHANT.BINDING.ALREADY_REVOKED',
    });
  });

  it('lists only authorized leaves, with cursor paging and an optional leaf filter', async () => {
    const { service } = setup();
    const a = await service.propose(maker, propose());
    const b = await service.propose(
      maker,
      propose({ merchant_account_ref: 'acct-22223333' }),
    );
    const page = await service.list(approver, { limit: 1 } as any);
    expect(page.data).toHaveLength(1);
    expect(page.meta).toMatchObject({ total: 2, limit: 1, hasMore: true });
    const rest = await service.list(approver, {
      limit: 5,
      after: page.meta.nextCursor,
    } as any);
    expect(rest.data.map((r: any) => r.id).sort()).toEqual(
      [a.id, b.id].filter((id) => id !== page.data[0].id),
    );
    const none = await service.list(approver, {
      organization_id: LEAF_B,
    } as any);
    expect(none).toEqual({
      data: [],
      meta: { total: 0, limit: 25, hasMore: false, nextCursor: null },
    });
    expect(
      (await service.list(approver, { organization_id: LEAF_A } as any)).meta
        .total,
    ).toBe(2);
  });
});
