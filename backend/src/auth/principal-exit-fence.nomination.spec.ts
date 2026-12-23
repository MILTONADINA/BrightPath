import {
  ADMIN,
  END,
  NOW,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { runExitFence } from './principal-exit-fence.helper';

/** feature-30 FR-025: the scheduled exit ends a named approver by appending. */
const fence = {
  id: '40000000-0000-4000-8000-000000000001',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  principal_id: PERSON,
  created_by: ADMIN,
  effective_at: NOW,
};

function exitWorld() {
  const w = world();
  const item = { kind: 'GRANTS', state: 'PENDING', detail: '' };
  Object.assign(w.db, {
    access_exit_work_items: {
      findMany: jest.fn(() => Promise.resolve([{ ...item }])),
      updateMany: jest.fn(({ data }: { data: Partial<typeof item> }) => {
        Object.assign(item, data);
        return Promise.resolve({ count: 1 });
      }),
    },
  });
  const live = w.nominated({ version: 1 });
  const scheduled = w.nominated({
    version: 1,
    effective_from: END,
    effective_to: null,
  });
  const role = w.seed({ role: 'teacher', principal_id: PERSON });
  const elsewhere = w.nominated({ version: 1, organization_id: SIBLING });
  return { ...w, item, live, scheduled, role, elsewhere };
}

describe('the exit fence and school-named approvers (FR-025)', () => {
  it('ends live and scheduled nominations by appending and fences the rest', async () => {
    const w = exitWorld();
    const before = structuredClone(w.live);
    const result = await runExitFence(w.tx, fence, NOW);
    expect(result.items.GRANTS).toBe('DONE');
    expect(w.item.detail).toBe('FENCED_3');
    expect(w.live).toEqual(before);
    expect(w.scheduled.status).toBe('ACTIVE');
    expect(w.role.status).toBe('REVOKED');
    expect(
      w.db.access_grant_revocations.rows.map((row) => row.grant_id).sort(),
    ).toEqual([w.live.id, w.scheduled.id].sort());
    expect(w.db.access_grant_revocations.rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          grant_id: w.live.id,
          reason: 'EXIT_FENCE',
          revoked_by: ADMIN,
          organization_id: SCHOOL,
        }),
      ]),
    );
    expect(w.updateMany).toHaveBeenCalledTimes(1);
  });

  it('leaves a nomination the school withdrew earlier alone, and still completes', async () => {
    const w = exitWorld();
    // Withdrawn by the school under its own intent; the row stays ACTIVE.
    w.db.access_grant_revocations.rows.push({
      id: 'withdrawal-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: w.live.id,
      intent_id: 'withdrawal-intent',
    });
    const result = await runExitFence(w.tx, fence, NOW);
    expect(result.items.GRANTS).toBe('DONE');
    expect(w.item.detail).toBe('FENCED_2');
    expect(w.db.access_grant_revocations.rows).toHaveLength(2);
  });

  it('finds a nomination past the first page of the leaver grant rows', async () => {
    const w = exitWorld();
    w.db.access_grants.rows.length = 1;
    // Ordered ids: the in-memory store does not sort, the database does.
    for (let index = 0; index < 100; index++)
      w.seed({
        id: `a-${String(index).padStart(3, '0')}`,
        principal_id: PERSON,
        role: 'teacher',
        status: 'REVOKED',
      });
    const late = w.nominated({ id: 'z-nomination', version: 1 });
    const result = await runExitFence(w.tx, fence, NOW);
    expect(result.items.GRANTS).toBe('DONE');
    expect(
      w.db.access_grant_revocations.rows.map((row) => row.grant_id),
    ).toEqual([late.id]);
  });

  it('completes for a leaver with 200 withdrawn nominations, and ends the role grant', async () => {
    const w = exitWorld();
    w.db.access_grants.rows.length = 1;
    for (let index = 0; index < 200; index++) {
      const id = `a-${String(index).padStart(3, '0')}`;
      w.nominated({ id, version: 1 });
      w.db.access_grant_revocations.rows.push({
        id: `w-${index}`,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        grant_id: id,
        intent_id: `withdrawn-${index}`,
      });
    }
    // Sorts after every nomination, past the 200 of one capped read.
    const role = w.seed({
      id: 'z-role',
      role: 'teacher',
      principal_id: PERSON,
    });
    const result = await runExitFence(w.tx, fence, NOW);
    expect(result.items.GRANTS).toBe('DONE');
    expect(w.item.detail).toBe('FENCED_1');
    expect(role.status).toBe('REVOKED');
  });

  /** 200 withdrawn nominations that sort first: one whole capped read. */
  function longHistory() {
    const w = exitWorld();
    w.db.access_grants.rows.length = 1;
    for (let index = 0; index < 200; index++) {
      const id = `a-${String(index).padStart(3, '0')}`;
      w.nominated({ id, version: 1 });
      w.db.access_grant_revocations.rows.push({
        id: `w-${index}`,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        grant_id: id,
        intent_id: `withdrawn-${index}`,
      });
    }
    const grants = (prefix: string, count: number, operation: string) =>
      Array.from({ length: count }, (_, index) =>
        w.seed({
          id: `${prefix}-${String(index).padStart(3, '0')}`,
          role: 'teacher',
          principal_id: PERSON,
          operations: [operation],
        }),
      );
    return { w, grants };
  }
  const active = (rows: { status?: unknown }[]) =>
    rows.filter((row) => row.status === 'ACTIVE').length;

  it('ends every one of 201 role grants behind a long history in one run', async () => {
    const { w, grants } = longHistory();
    const roles = grants('r', 201, 'BP-GRANT-ISSUE-001');
    const result = await runExitFence(w.tx, fence, NOW);
    expect(result.items.GRANTS).toBe('DONE');
    expect(w.item.detail).toBe('FENCED_201');
    expect(active(roles)).toBe(0);
  });

  it('asks for longer than the 5 s default, since one run ends every grant', async () => {
    const w = exitWorld();
    await runExitFence(w.tx, fence, NOW);
    expect(w.db.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      timeout: 60_000,
    });
  });

  it('leaves a tenant-wide grant of the leaver alone', async () => {
    const w = exitWorld();
    const tenantWide = w.seed({
      id: 'z-tenant',
      organization_id: null,
      scope_kind: 'TENANT',
      role: null,
      principal_id: PERSON,
      operations: ['access.tenant_grant.revoke'],
    });
    const result = await runExitFence(w.tx, fence, NOW);
    expect(result.items.GRANTS).toBe('DONE');
    expect(tenantWide.status).toBe('ACTIVE');
  });

  it('is not held up by grants the exit keeps', async () => {
    const { w, grants } = longHistory();
    const kept = grants('p', 200, 'payroll.recovery');
    const roles = grants('r', 1, 'BP-GRANT-ISSUE-001');
    const result = await runExitFence(w.tx, fence, NOW);
    expect(result.items.GRANTS).toBe('DONE');
    expect(active(roles)).toBe(0);
    expect(active(kept)).toBe(200);
  });

  it('succeeds on a later run and ends nothing twice', async () => {
    const w = exitWorld();
    await runExitFence(w.tx, fence, NOW);
    w.item.state = 'FAILED';
    const again = await runExitFence(w.tx, fence, NOW);
    expect(again.items.GRANTS).toBe('DONE');
    expect(w.item.detail).toBe('FENCED_0');
    expect(w.db.access_grant_revocations.rows).toHaveLength(2);
  });
});
