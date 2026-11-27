import {
  PAGE_LIMIT_MAX,
  canonicalDigest,
  clampPageLimit,
  decodeBoundCursor,
  encodeBoundCursor,
  toBoundPage,
  type CursorBinding,
} from './page-consistency.helper';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';

const binding: CursorBinding = {
  principalId: 'p-1',
  tenantId: 't-1',
  queryDigest: canonicalDigest({ action: 'UPDATE' }),
  consistency: 'LIVE_KEYSET',
};
const NOW = 1_800_000_000_000;

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (err) {
    return err instanceof DomainException ? err.code : 'OTHER';
  }
  return undefined;
}

describe('FR-008 page consistency: declared semantics, max 100, bound opaque cursors', () => {
  it('FR-008: clamps every page to at most 100 rows with default 25', () => {
    expect(clampPageLimit(undefined)).toBe(25);
    expect(clampPageLimit(0)).toBe(25);
    expect(clampPageLimit(-5)).toBe(25);
    expect(clampPageLimit(5000)).toBe(PAGE_LIMIT_MAX);
    expect(clampPageLimit(42.9)).toBe(42);
  });

  it('FR-008: a cursor round-trips only for the same principal, tenant, query and consistency', () => {
    const cursor = encodeBoundCursor('row-9', binding, NOW + 1000);
    expect(decodeBoundCursor(cursor, binding, NOW)).toBe('row-9');
    for (const other of [
      { ...binding, principalId: 'p-2' },
      { ...binding, tenantId: 't-2' },
      { ...binding, queryDigest: canonicalDigest({ action: 'DELETE' }) },
      { ...binding, consistency: 'SNAPSHOT' as const, snapshotId: 's-1' },
    ]) {
      expect(codeOf(() => decodeBoundCursor(cursor, other, NOW))).toBe(
        ErrorCode.PAGE_CURSOR_INVALID,
      );
    }
  });

  it('FR-008: expired, malformed and oversized cursors fail with PAGE.CURSOR.INVALID and no data', () => {
    const expired = encodeBoundCursor('row-9', binding, NOW - 1);
    expect(codeOf(() => decodeBoundCursor(expired, binding, NOW))).toBe(
      ErrorCode.PAGE_CURSOR_INVALID,
    );
    expect(
      codeOf(() => decodeBoundCursor('not-base64-json', binding, NOW)),
    ).toBe(ErrorCode.PAGE_CURSOR_INVALID);
    expect(
      codeOf(() => decodeBoundCursor('x'.repeat(3000), binding, NOW)),
    ).toBe(ErrorCode.PAGE_CURSOR_INVALID);
    const legacy = Buffer.from(
      JSON.stringify({ version: 2, id: 'row-9' }),
    ).toString('base64url');
    expect(codeOf(() => decodeBoundCursor(legacy, binding, NOW))).toBe(
      ErrorCode.PAGE_CURSOR_INVALID,
    );
  });

  it('FR-008: the cursor is opaque — it carries neither tenant nor principal in clear text', () => {
    const cursor = encodeBoundCursor('row-9', binding, NOW + 1000);
    const decoded = Buffer.from(cursor, 'base64url').toString('utf8');
    expect(decoded).not.toContain('t-1');
    expect(decoded).not.toContain('p-1');
  });

  it('FR-008: a LIVE_KEYSET page declares its semantics and never claims a complete cohort', () => {
    const rows = Array.from({ length: 4 }, (_, i) => ({ id: `r${i}` }));
    const page = toBoundPage(rows, 3, binding, NOW + 1000);
    expect(page.data).toHaveLength(3);
    expect(page.meta.consistency).toBe('LIVE_KEYSET');
    expect(page.meta.complete_cohort).toBe(false);
    expect(page.meta.cohort).toBeUndefined();
    expect(decodeBoundCursor(page.meta.nextCursor!, binding, NOW)).toBe('r3');
  });
});
