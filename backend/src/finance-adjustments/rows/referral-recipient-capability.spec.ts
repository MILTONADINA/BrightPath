import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  FOREIGN_PLAN,
  OTHER_TENANT,
  PLAN,
  RECIPIENT,
  REFERRAL_INTENT,
  SOMEONE_ELSE,
  recipientGrant,
  referralWorld,
} from './referral-fixtures';
import { OTHER_SCHOOL, PREPARER, principal } from './row-fixtures';

/**
 * FR-026 (BP-FINANCE-PAYMENT-PLAN-001): a referral recipient must hold a LIVE
 * grant carrying `finance.plan.referral.read` in the same tenant and school,
 * checked at creation and again at every read. A recipient without it is
 * refused at creation with the module's not-found answer (the one an unknown
 * plan gets), so the refusal does not say who exists, and nothing is written.
 *
 * The Prisma double reproduces the grant store reads (access_grants,
 * access_grant_revocations, organizations); the predicates it applies are the
 * ones the store's own helper sends, so these tests prove the service asks
 * the store the right question, not that PostgreSQL answers it.
 */
const REQ =
  'BP-FINANCE-PAYMENT-PLAN-001 BP-FINANCE-PAYMENT-PLAN-AC-001 FR-026 US-18.6';

const authoriser = () =>
  principal({ operationId: 'finance.plan_referral.create', actorId: PREPARER });
const reader = () =>
  principal({ operationId: 'finance.plan_referral.read', actorId: RECIPIENT });
const body = () => ({
  intent_id: REFERRAL_INTENT,
  purpose: 'support' as const,
  recipient_id: RECIPIENT,
});

async function caughtBy(call: () => Promise<unknown>): Promise<unknown> {
  try {
    await call();
  } catch (error) {
    return error;
  }
  return undefined;
}

type World = ReturnType<typeof referralWorld>;

async function expectRefusedAtCreation(world: World): Promise<void> {
  const unknownPlan = await caughtBy(() =>
    referralWorld().service.create(authoriser(), FOREIGN_PLAN, body()),
  );
  const refusal = await caughtBy(() =>
    world.service.create(authoriser(), PLAN, body()),
  );
  expect(refusal).toBeInstanceOf(DomainException);
  expect((refusal as DomainException).code).toBe(
    ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
  );
  // The same answer an unknown plan gets: no oracle on who holds what.
  expect((refusal as DomainException).message).toBe(
    (unknownPlan as DomainException).message,
  );
  expect(world.referrals).toHaveLength(0);
  expect(world.audits).toHaveLength(0);
  expect(world.writes).toHaveLength(0);
}

describe('FR-026 referral recipient must hold finance.plan.referral.read', () => {
  it(`${REQ} referral capability: a recipient holding a live grant carrying the capability in the same tenant and school is accepted`, async () => {
    const world = referralWorld();
    const made = await world.service.create(authoriser(), PLAN, body());
    expect(made).toMatchObject({ recipient_id: RECIPIENT, replayed: false });
    expect(world.referrals).toHaveLength(1);
  });

  it(`${REQ} referral capability: a recipient with no grant at all is refused at creation with the unknown-plan answer and nothing is written`, async () => {
    await expectRefusedAtCreation(referralWorld({ grants: [] }));
  });

  it(`${REQ} referral capability: the real role mapping carries no role for the capability, so no recipient qualifies until an owner maps one`, async () => {
    await expectRefusedAtCreation(referralWorld({ mapping: {} }));
  });

  it(`${REQ} referral capability: a role whose mapping lacks the capability does not qualify`, async () => {
    await expectRefusedAtCreation(
      referralWorld({ grants: [recipientGrant({ role: 'teacher' })] }),
    );
  });

  it(`${REQ} referral capability: a grant at another school of the tenant does not qualify`, async () => {
    await expectRefusedAtCreation(
      referralWorld({
        grants: [recipientGrant({ organization_id: OTHER_SCHOOL })],
      }),
    );
  });

  it(`${REQ} referral capability: a grant in another tenant does not qualify`, async () => {
    await expectRefusedAtCreation(
      referralWorld({ grants: [recipientGrant({ tenant_id: OTHER_TENANT })] }),
    );
  });

  it(`${REQ} referral capability: a revoked grant does not qualify`, async () => {
    const world = referralWorld();
    world.grantRevocations.push({
      tenant_id: recipientGrant().tenant_id,
      grant_id: recipientGrant().id,
    });
    await expectRefusedAtCreation(world);
  });

  it(`${REQ} referral capability: an expired grant and a grant not yet effective do not qualify`, async () => {
    await expectRefusedAtCreation(
      referralWorld({
        grants: [
          recipientGrant({ effective_to: new Date(Date.UTC(2026, 5, 1)) }),
        ],
      }),
    );
    await expectRefusedAtCreation(
      referralWorld({
        grants: [
          recipientGrant({ effective_from: new Date(Date.UTC(2099, 0, 1)) }),
        ],
      }),
    );
  });

  it(`${REQ} referral capability: a grant whose school is deactivated does not qualify`, async () => {
    const world = referralWorld();
    world.organizations[0].is_active = false;
    await expectRefusedAtCreation(world);
  });

  it(`${REQ} referral capability: a grant that is not ACTIVE does not qualify`, async () => {
    await expectRefusedAtCreation(
      referralWorld({ grants: [recipientGrant({ status: 'SUSPENDED' })] }),
    );
  });

  it(`${REQ} referral capability: the check runs at every read, so a grant revoked after creation ends the read at once, unaudited`, async () => {
    const world = referralWorld();
    const made = await world.service.create(authoriser(), PLAN, body());
    await expect(world.service.read(reader(), made.id)).resolves.toMatchObject({
      referral_id: made.id,
    });
    world.grantRevocations.push({
      tenant_id: recipientGrant().tenant_id,
      grant_id: recipientGrant().id,
    });
    const refusal = await caughtBy(() => world.service.read(reader(), made.id));
    expect((refusal as DomainException).code).toBe(
      ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    );
    expect(world.audits.map((a) => a.action)).toEqual([
      'finance.plan_referral.created',
      'finance.plan_referral.read',
    ]);
  });

  it(`${REQ} referral capability: a recipient whose role loses the capability from the mapping is refused at the next read`, async () => {
    const mapped = referralWorld();
    const made = await mapped.service.create(authoriser(), PLAN, body());
    // Same referral rows, a service whose mapping no longer carries it.
    const unmapped = referralWorld({ mapping: {} });
    unmapped.referrals.push(...mapped.referrals);
    unmapped.agreements.splice(
      0,
      unmapped.agreements.length,
      ...mapped.agreements,
    );
    await expect(
      unmapped.service.read(reader(), made.id),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND });
    expect(unmapped.audits).toHaveLength(0);
  });

  it(`${REQ} referral capability: after the recipient loses the capability the author's replay of the same create returns the committed referral, while a new intent or a different body is still refused`, async () => {
    const world = referralWorld();
    const made = await world.service.create(authoriser(), PLAN, body());
    world.grantRevocations.push({
      tenant_id: recipientGrant().tenant_id,
      grant_id: recipientGrant().id,
    });
    const replay = await world.service.create(authoriser(), PLAN, body());
    expect(replay).toMatchObject({ id: made.id, replayed: true });
    expect(world.referrals).toHaveLength(1);
    expect(world.audits).toHaveLength(1);
    // Another actor with the same intent is the typed conflict.
    await expect(
      world.service.create(
        principal({
          operationId: 'finance.plan_referral.create',
          actorId: SOMEONE_ELSE,
        }),
        PLAN,
        body(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_INTENT_REUSED });
    // A different body with the same intent is the typed conflict.
    await expect(
      world.service.create(authoriser(), PLAN, {
        ...body(),
        purpose: 'aid' as const,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_INTENT_REUSED });
    // The capability still gates a NEW referral.
    await expect(
      world.service.create(authoriser(), PLAN, {
        ...body(),
        intent_id: 'b3333333-3333-4333-8333-333333333333',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND });
    expect(world.referrals).toHaveLength(1);
  });
});
