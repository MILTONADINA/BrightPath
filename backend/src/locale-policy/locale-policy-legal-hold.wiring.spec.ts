/**
 * Feature 24 LC-002 wiring with feature 30 FR-026: publishing and lifting a
 * legal hold ask the school-named approver grant (family privacy.legal_hold)
 * on the transaction that writes the hold.
 */
import { randomUUID } from 'node:crypto';
import {
  ADMIN,
  OTHER,
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import type * as ApproverFamilies from '../approver-grants/approver-families';
import { compileWiring } from '../institution-rules/wave-wiring.spec-helper';
import { LocalePolicyLegalHoldService } from './locale-policy-legal-hold.service';
import { LocalePolicyLifecycleModule } from './locale-policy-lifecycle.module';
import { memoryDb } from './locale-policy-memory-db.spec-helper';

// SIMULATION: the approver-grants job lists `privacy.legal_hold`; this branch
// does not have that commit yet. The real list stays closed for every other
// name. Delete this mock at the join.
jest.mock('../approver-grants/approver-families', () => {
  const real = jest.requireActual<typeof ApproverFamilies>(
    '../approver-grants/approver-families',
  );
  return {
    ...real,
    approverOperation: (family: string) =>
      family === 'privacy.legal_hold'
        ? `${real.APPROVER_OPERATION_PREFIX}${family}`
        : real.approverOperation(family),
  };
});

/** ADMIN drafts and is also named: only the never-your-own-draft rule stops them. */
async function setup() {
  const approvers = world();
  const memory = memoryDb({ locale_policy_effect_intents: [['intent_id']] });
  let inTransaction = false;
  let withdraw: string | null = null;
  const locksTakenInside: boolean[] = [];
  const grants = new Map(
    [PERSON, ADMIN].map((principal_id) => [
      principal_id,
      approvers.nominated({
        principal_id,
        operations: ['school.named_approver.privacy.legal_hold'],
      }),
    ]),
  );
  approvers.db.$executeRaw.mockImplementation(() => {
    locksTakenInside.push(inTransaction);
    // Another writer's withdrawal commits while this one waits for the lock.
    if (withdraw)
      approvers.db.access_grant_revocations.rows.push({
        grant_id: grants.get(withdraw)?.id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    return Promise.resolve(1);
  });
  const database: Record<string, unknown> = {
    ...approvers.db,
    privacy_legal_hold_drafts: memory.db.privacy_legal_hold_drafts,
    privacy_legal_hold_publications: memory.db.privacy_legal_hold_publications,
    privacy_legal_hold_lifts: memory.db.privacy_legal_hold_lifts,
    privacy_legal_holds: memory.db.privacy_legal_holds,
    locale_policy_effect_intents: memory.db.locale_policy_effect_intents,
    $transaction: async (work: (tx: object) => Promise<unknown>) => {
      inTransaction = true;
      try {
        return await work(database);
      } finally {
        inTransaction = false;
      }
    },
  };
  const wiring = await compileWiring(LocalePolicyLifecycleModule, database);
  const service = (sub: string) =>
    wiring.resolve(LocalePolicyLegalHoldService, {
      sub,
      tenant_id: TENANT,
    });
  const actor = (actorId: string) => ({
    tenantId: TENANT,
    actorId,
    scope: { tenantWide: false, organizationIds: [SCHOOL] },
  });
  const draft = await (
    await service(ADMIN)
  ).draft(actor(ADMIN), {
    intent_id: randomUUID(),
    organization_id: SCHOOL,
    subject_ref: randomUUID(),
    ground: 'synthetic ground',
    authority: 'synthetic authority',
    reason: 'synthetic test record',
  });
  const publish = async (sub: string) =>
    (await service(sub)).publish(actor(sub), draft.id, SCHOOL, {
      intent_id: randomUUID(),
    });
  const lift = async (sub: string, holdId: string) =>
    (await service(sub)).lift(actor(sub), holdId, SCHOOL, {
      intent_id: randomUUID(),
      reason: 'synthetic lift',
      evidence_ref: 'evidence-test',
    });
  return {
    ...wiring,
    publish,
    lift,
    locksTakenInside,
    holds: () => memory.rowsOf('privacy_legal_holds'),
    withdrawNomination: (personId: string) => (withdraw = personId),
  };
}

describe('Feature 24 LC-002 legal hold approver wiring', () => {
  it('admits the person the school named to publish and to lift, and refuses the drafter, the placer and an unnamed person', async () => {
    const { publish, lift, holds, locksTakenInside, app } = await setup();
    await expect(publish(ADMIN)).rejects.toMatchObject({
      code: 'LOCALE.APPROVER.SELF',
    });
    await expect(publish(OTHER)).rejects.toMatchObject({
      code: 'LOCALE.APPROVER.NOT_NAMED',
    });
    expect(holds()).toHaveLength(0);
    const hold = await publish(PERSON);
    expect(hold).toMatchObject({ placed_by: PERSON, in_force: true });
    await expect(lift(PERSON, hold.id)).rejects.toMatchObject({
      code: 'LOCALE.HOLD.LIFT_BY_PLACER',
    });
    await expect(lift(OTHER, hold.id)).rejects.toMatchObject({
      code: 'LOCALE.APPROVER.NOT_NAMED',
    });
    await expect(lift(ADMIN, hold.id)).resolves.toMatchObject({
      in_force: false,
    });
    // Every grant lock is held by the transaction that writes the hold.
    expect(locksTakenInside.length).toBeGreaterThan(0);
    expect(locksTakenInside.every(Boolean)).toBe(true);
    await app.close();
  });

  it('places nothing when the nomination is withdrawn before the publication is written', async () => {
    const { publish, holds, withdrawNomination, app } = await setup();
    withdrawNomination(PERSON);
    await expect(publish(PERSON)).rejects.toMatchObject({
      code: 'LOCALE.APPROVER.NOT_NAMED',
    });
    expect(holds()).toHaveLength(0);
    await app.close();
  });

  it('releases nothing when the nomination is withdrawn before the lift is written', async () => {
    const { publish, lift, holds, withdrawNomination, app } = await setup();
    const hold = await publish(PERSON);
    withdrawNomination(ADMIN);
    await expect(lift(ADMIN, hold.id)).rejects.toMatchObject({
      code: 'LOCALE.APPROVER.NOT_NAMED',
    });
    expect(holds().map((row) => row.released_at ?? null)).toEqual([null]);
    await app.close();
  });
});
