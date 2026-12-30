import {
  assertSnapshotStable,
  toBoundPage,
  type CursorBinding,
} from './page-consistency.helper';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import { readCompleteSet } from './complete-read.helper';

const NOW = 1_800_000_000_000;
const snapshot = { expires_at: new Date(NOW + 60_000), cohort_count: 7 };

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (err) {
    return err instanceof DomainException ? err.code : 'OTHER';
  }
  return undefined;
}

describe('FR-009 complete-cohort claims bind to one snapshot or restart with a typed error', () => {
  it('FR-009: an unexpired snapshot whose cohort is unchanged is served', () => {
    expect(() => assertSnapshotStable(snapshot, 7, NOW)).not.toThrow();
  });

  it('FR-009: a drifted cohort is PAGE.SNAPSHOT.EXPIRED (409), never a silently different cohort', () => {
    expect(codeOf(() => assertSnapshotStable(snapshot, 6, NOW))).toBe(
      ErrorCode.PAGE_SNAPSHOT_EXPIRED,
    );
    expect(codeOf(() => assertSnapshotStable(snapshot, 8, NOW))).toBe(
      ErrorCode.PAGE_SNAPSHOT_EXPIRED,
    );
  });

  it('FR-009: an expired snapshot is a typed restart carrying a restart hint', () => {
    try {
      assertSnapshotStable(snapshot, 7, NOW + 60_000);
      throw new Error('expected restart');
    } catch (err) {
      expect(err).toBeInstanceOf(DomainException);
      const ex = err as DomainException;
      expect(ex.code).toBe(ErrorCode.PAGE_SNAPSHOT_EXPIRED);
      expect(ex.getStatus()).toBe(409);
      expect(ex.details).toEqual({ restart: 'CREATE_NEW_SNAPSHOT' });
    }
  });

  it('FR-009: only a SNAPSHOT page states a cohort total; a LIVE page never does', () => {
    const live: CursorBinding = {
      principalId: 'p',
      tenantId: 't',
      queryDigest: 'q',
      consistency: 'LIVE_KEYSET',
    };
    const cohort = {
      total: 7,
      as_of: new Date(NOW).toISOString(),
      snapshot_id: 's',
    };
    expect(
      toBoundPage([{ id: 'a' }], 25, live, NOW, cohort).meta.cohort,
    ).toBeUndefined();
    const snap = { ...live, consistency: 'SNAPSHOT' as const, snapshotId: 's' };
    const page = toBoundPage([{ id: 'a' }], 25, snap, NOW, cohort);
    expect(page.meta.cohort).toEqual(cohort);
    expect(page.meta.complete_cohort).toBe(true);
  });

  it('FR-009: a complete read over the ceiling fails loudly instead of truncating', async () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}` }));
    await expect(
      readCompleteSet(
        'rows',
        (take, cursor) => {
          const start = cursor ? rows.findIndex((r) => r.id === cursor) + 1 : 0;
          return Promise.resolve(rows.slice(start, start + take));
        },
        { pageSize: 5, ceiling: 10 },
      ),
    ).rejects.toBeInstanceOf(DomainException);
  });
});
