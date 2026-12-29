import { Logger } from '@nestjs/common';
import {
  ADMIN,
  NOW,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { endErasedTenantGrants } from './gdpr-canonical-membership.helper';

/** feature-30 FR-025: data erasure ends a named approver by appending. */
function erasureWorld() {
  const w = world();
  const clock = w.db.$queryRaw.getMockImplementation();
  /** The adapter's own SELECT: active, unrevoked grants of the subject. */
  const subject = () =>
    w.db.access_grants.rows.filter(
      (row) =>
        row.principal_id === PERSON &&
        row.status === 'ACTIVE' &&
        !w.db.access_grant_revocations.rows.some((r) => r.grant_id === row.id),
    );
  w.db.$queryRaw.mockImplementation((query) => {
    if (query?.text.includes('clock_timestamp') && clock) return clock(query);
    const rows: unknown = query?.values[2] ? [] : subject();
    return Promise.resolve(rows as never);
  });
  return w;
}
const erase = (w: ReturnType<typeof erasureWorld>, actor?: string) =>
  w.db.$transaction((tx) =>
    endErasedTenantGrants(tx, PERSON, TENANT, NOW, actor),
  );

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

describe('data erasure and school-named approvers (FR-025)', () => {
  it('ends every nomination of the subject by appending, in each school', async () => {
    const w = erasureWorld();
    // Rows are read in id order, so the ids fix the order of the facts.
    const here = w.nominated({ version: 1, id: 'nomination-1' });
    const there = w.nominated({
      version: 1,
      id: 'nomination-2',
      organization_id: SIBLING,
    });
    const before = structuredClone([here, there]);
    await erase(w, ADMIN);
    expect([here, there]).toEqual(before);
    expect(w.updateMany).not.toHaveBeenCalled();
    expect(
      w.db.access_grant_revocations.rows.map((row) => [
        row.organization_id,
        row.reason,
        row.revoked_by,
      ]),
    ).toEqual([
      [SCHOOL, 'gdpr_erasure', ADMIN],
      [SIBLING, 'gdpr_erasure', ADMIN],
    ]);
  });

  it('refuses with a stable code when the actor is the erased person', async () => {
    const w = erasureWorld();
    w.nominated({ version: 1 });
    await expect(erase(w, PERSON)).rejects.toMatchObject({
      response: { code: 'APPROVER_SELF_NAMING' },
    });
    expect(w.db.access_grant_revocations.rows).toHaveLength(0);
    expect(w.db.access_grant_events.rows).toHaveLength(0);
  });
});
