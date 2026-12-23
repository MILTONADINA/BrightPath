import { Logger } from '@nestjs/common';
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
    await expect(endNominations(w.tx, exit())).resolves.toEqual({ ended: 2 });
    expect(
      w.db.access_grant_revocations.rows.map((row) => row.grant_id).sort(),
    ).toEqual([live.id, scheduled.id].sort());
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

  it('leaves rows of another tenant alone, and their withdrawal facts end nothing here', async () => {
    const w = world();
    const live = w.nominated({ version: 1 });
    w.nominated({ tenant_id: FOREIGN });
    // Another tenant's fact, and another school's, that name this row.
    w.db.access_grant_revocations.rows.push(
      { tenant_id: FOREIGN, organization_id: SCHOOL, grant_id: live.id },
      { tenant_id: TENANT, organization_id: SIBLING, grant_id: live.id },
    );
    await expect(endNominations(w.tx, exit())).resolves.toEqual({ ended: 1 });
    expect(w.db.access_grant_revocations.rows.at(-1)?.grant_id).toBe(live.id);
  });

  it('does nothing for a nomination that already ended, so a resumed run succeeds', async () => {
    const w = world();
    w.nominated({ version: 1 });
    await endNominations(w.tx, exit());
    await expect(endNominations(w.tx, exit())).resolves.toEqual({ ended: 0 });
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
    ).resolves.toEqual({ ended: 0 });
  });

  it('ends a nomination whatever its family: the database keeps every one append-only', async () => {
    const w = world();
    const retired = w.nominated({
      operations: ['school.named_approver.a_family_no_longer_listed'],
    });
    await expect(endNominations(w.tx, exit())).resolves.toEqual({ ended: 1 });
    expect(w.db.access_grant_revocations.rows[0].grant_id).toBe(retired.id);
  });

  it('ends every page of nominations', async () => {
    const w = world();
    // Ordered ids: the in-memory store does not sort, the database does.
    for (let index = 0; index < 201; index++)
      w.nominated({ id: `grant-${String(index).padStart(3, '0')}` });
    await expect(endNominations(w.tx, exit())).resolves.toEqual({
      ended: 201,
    });
    expect(
      new Set(w.db.access_grant_revocations.rows.map((row) => row.grant_id))
        .size,
    ).toBe(201);
  });

  it('does not refuse at a ceiling: it reads past 200,000 rows to the database clock (FR-036)', async () => {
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
    // No database time, so the run stops here and not after 200,000 writes.
    w.db.$queryRaw.mockResolvedValue([]);
    await expect(endNominations(w.tx, erasure())).rejects.toMatchObject({
      response: { code: 'APPROVER_ENDING_INCOMPLETE' },
    });
    // 1,001 full pages and the empty one that ends the list.
    expect(pages).toBe(1002);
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
    await expect(endNominations(w.tx, erasure())).resolves.toEqual({
      ended: 2,
    });
    expect(
      w.db.access_grant_revocations.rows.map((row) => row.grant_id).sort(),
    ).toEqual([first.id, second.id].sort());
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
      ended: 0,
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
