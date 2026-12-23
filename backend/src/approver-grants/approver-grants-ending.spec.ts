import { Logger, PayloadTooLargeException } from '@nestjs/common';
import {
  endNominations,
  isApproverNomination,
  type NominationEnding,
} from './approver-grants-ending.helper';
import {
  ADMIN,
  END,
  FAMILY,
  FOREIGN,
  NOW,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from './approver-grants.spec-helper';

/** feature-30 FR-025: exit and erasure end a nomination by appending only. */
type World = ReturnType<typeof world>;
const exit = (over: Partial<NominationEnding> = {}): NominationEnding => ({
  tenantId: TENANT,
  personId: PERSON,
  actorId: ADMIN,
  organizationId: SCHOOL,
  reason: 'EXIT_FENCE',
  intent: (grant) => ({
    intentId: `exit-${grant.id}-${grant.version}`,
    digest: `exit-digest-${grant.id}`,
  }),
  ...over,
});
const erasure = (over: Partial<NominationEnding> = {}): NominationEnding =>
  exit({ organizationId: undefined, reason: 'gdpr_erasure', ...over });
const lockKeys = (w: World) =>
  w.db.$executeRaw.mock.calls.map(([query]) => query?.values[0]);

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

describe('the exit adapter ending (FR-025)', () => {
  it('appends revocation, event and audit for this school, scheduled nominations included, and changes no row', async () => {
    const w = world();
    const live = w.nominated({ version: 1 });
    const scheduled = w.nominated({ version: 1, effective_from: END });
    w.nominated({ organization_id: SIBLING });
    const before = structuredClone(w.db.access_grants.rows);
    const result = await endNominations(w.tx, exit());
    expect([...result.ended].sort()).toEqual([live.id, scheduled.id].sort());
    expect(w.db.access_grants.rows).toEqual(before);
    expect(w.db.access_grant_revocations.rows).toHaveLength(2);
    expect(w.db.access_grant_events.rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          grant_id: live.id,
          kind: 'REVOKED',
          intent_id: `exit-${String(live.id)}-1`,
          request_digest: `exit-digest-${String(live.id)}`,
          actor_id: ADMIN,
          reason: 'EXIT_FENCE',
          effective_at: NOW,
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
      ]),
    );
    expect(w.db.audit_logs.rows).toHaveLength(2);
    expect(lockKeys(w)).toEqual([`access-role-grants:${TENANT}:${SCHOOL}`]);
  });

  it('does nothing for a nomination that already ended, so a resumed run succeeds', async () => {
    const w = world();
    w.nominated({ version: 1 });
    await endNominations(w.tx, exit());
    await expect(endNominations(w.tx, exit())).resolves.toEqual({ ended: [] });
    expect(w.db.access_grant_revocations.rows).toHaveLength(1);
    expect(w.db.access_grant_events.rows).toHaveLength(1);
  });

  it('refuses when the actor is the nominee, and writes nothing', async () => {
    const w = world();
    w.nominated();
    await expect(
      endNominations(w.tx, exit({ actorId: PERSON.toUpperCase() })),
    ).rejects.toMatchObject({ response: { code: 'APPROVER_SELF_NAMING' } });
    expect(w.db.access_grant_revocations.rows).toHaveLength(0);
  });

  it('is a no-op for a person who was never named, even when they act on themselves', async () => {
    const w = world();
    await expect(
      endNominations(w.tx, exit({ actorId: PERSON })),
    ).resolves.toEqual({ ended: [] });
  });

  it('ends every page of nominations', async () => {
    const w = world();
    // Ordered ids: the in-memory store does not sort, the database does.
    for (let index = 0; index < 201; index++)
      w.nominated({ id: `grant-${String(index).padStart(3, '0')}` });
    const result = await endNominations(w.tx, exit());
    expect(new Set(result.ended).size).toBe(201);
  });

  it('refuses past the materialisation ceiling instead of ending part of the list (INV-TRUTH-006)', async () => {
    const w = world();
    const row = w.nominated();
    // Full pages beyond 200,000 rows, then the end of the table.
    let pages = 0;
    w.db.access_grants.findMany.mockImplementation(() => {
      const page = pages++;
      return Promise.resolve(
        page > 1000
          ? []
          : Array.from({ length: 200 }, (_, index) => ({
              ...row,
              id: `grant-${page}-${index}`,
            })),
      );
    });
    // Without a ceiling the run stops at this clock, not after 200,000 writes.
    w.db.$queryRaw.mockResolvedValue([]);
    await expect(endNominations(w.tx, erasure())).rejects.toBeInstanceOf(
      PayloadTooLargeException,
    );
    expect(pages).toBe(1001);
    expect(w.db.$executeRaw).not.toHaveBeenCalled();
    expect(w.db.access_grant_revocations.rows).toHaveLength(0);
  });

  it('recognises a nomination by its operation, whatever family', () => {
    expect(isApproverNomination([`school.named_approver.${FAMILY}`])).toBe(
      true,
    );
    expect(isApproverNomination(['BP-GRANT-ISSUE-001'])).toBe(false);
    expect(isApproverNomination([])).toBe(false);
  });
});

describe('the data-erasure adapter ending (FR-025)', () => {
  it('ends the person nominations of every school of this tenant only, locking schools in ascending order', async () => {
    const w = world();
    const second = w.nominated({ organization_id: SIBLING });
    const first = w.nominated();
    w.nominated({ tenant_id: FOREIGN });
    w.nominated({ principal_id: OTHER });
    const before = structuredClone(w.db.access_grants.rows);
    const result = await endNominations(w.tx, erasure());
    expect([...result.ended].sort()).toEqual([first.id, second.id].sort());
    expect(w.db.access_grants.rows).toEqual(before);
    expect(lockKeys(w)).toEqual([
      `access-role-grants:${TENANT}:${SCHOOL}`,
      `access-role-grants:${TENANT}:${SIBLING}`,
    ]);
    expect(
      w.db.access_grant_revocations.rows.map((row) => [
        row.tenant_id,
        row.organization_id,
        row.reason,
      ]),
    ).toEqual(
      expect.arrayContaining([
        [TENANT, SCHOOL, 'gdpr_erasure'],
        [TENANT, SIBLING, 'gdpr_erasure'],
      ]),
    );
  });

  it('takes no lock and writes nothing for a person who was never named', async () => {
    const w = world();
    await expect(endNominations(w.tx, erasure())).resolves.toEqual({
      ended: [],
    });
    expect(w.db.$executeRaw).not.toHaveBeenCalled();
    expect(w.db.access_grant_revocations.rows).toHaveLength(0);
  });

  it('fails for a retry when a school appears after the locks were taken', async () => {
    const w = world();
    w.nominated();
    w.db.$executeRaw.mockImplementationOnce(() => {
      w.nominated({ organization_id: SIBLING });
      return Promise.resolve(1);
    });
    await expect(endNominations(w.tx, erasure())).rejects.toMatchObject({
      response: { code: 'APPROVER_ENDING_INCOMPLETE' },
    });
    expect(w.db.access_grant_revocations.rows).toHaveLength(0);
  });

  it('writes nothing when the database gives no usable clock', async () => {
    const w = world();
    w.nominated();
    w.db.$queryRaw.mockResolvedValueOnce([]);
    await expect(endNominations(w.tx, erasure())).rejects.toMatchObject({
      response: { code: 'APPROVER_ENDING_INCOMPLETE' },
    });
    expect(w.db.access_grant_revocations.rows).toHaveLength(0);
  });
});
