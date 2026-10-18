import { DomainException } from './errors/domain.exception';
import { readCompleteSet } from './complete-read.helper';

/**
 * INV-TRUTH-004 / INV-TRUTH-006 — the walk must reach the END of the set, and
 * must ERROR rather than truncate when the set is bigger than the endpoint can
 * answer completely.
 */
describe('readCompleteSet', () => {
  const row = (i: number) => ({ id: `r-${String(i).padStart(4, '0')}`, i });

  /** In-memory keyset source: the ONLY way to advance is the cursor. */
  function source(total: number) {
    const rows = Array.from({ length: total }, (_, i) => row(i));
    const fetchPage = jest.fn(
      (take: number, cursorId: string | null): Promise<typeof rows> => {
        const from = cursorId
          ? rows.findIndex((r) => r.id === cursorId) + 1
          : 0;
        return Promise.resolve(rows.slice(from, from + take));
      },
    );
    return { rows, fetchPage };
  }

  it('returns the WHOLE set, not the first page', async () => {
    const { rows, fetchPage } = source(2_500);
    const out = await readCompleteSet('rows', fetchPage, {
      pageSize: 1_000,
      ceiling: 10_000,
    });
    expect(out).toHaveLength(2_500);
    expect(out.at(-1)).toEqual(rows.at(-1));
    // 3 pages: 1000, 1000, 500 (the short page ends the walk).
    expect(fetchPage).toHaveBeenCalledTimes(3);
    expect(fetchPage.mock.calls[1][1]).toBe('r-0999');
  });

  it('stops after one round trip when the first page is short', async () => {
    const { fetchPage } = source(7);
    await expect(
      readCompleteSet('rows', fetchPage, { pageSize: 100, ceiling: 1_000 }),
    ).resolves.toHaveLength(7);
    expect(fetchPage).toHaveBeenCalledTimes(1);
    expect(fetchPage.mock.calls[0][1]).toBeNull();
  });

  it('spends one extra empty round trip rather than guessing a full last page', async () => {
    const { fetchPage } = source(200);
    await expect(
      readCompleteSet('rows', fetchPage, { pageSize: 100, ceiling: 1_000 }),
    ).resolves.toHaveLength(200);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it('throws — never truncates — once the set passes the ceiling', async () => {
    const { fetchPage } = source(5_000);
    const walk = readCompleteSet('this catalogue', fetchPage, {
      pageSize: 1_000,
      ceiling: 2_500,
    });
    await expect(walk).rejects.toBeInstanceOf(DomainException);
    await expect(walk).rejects.toMatchObject({
      response: {
        details: { subject: 'this catalogue', ceiling: 2_500 },
      },
    });
  });

  it('accepts a set that exactly fills the ceiling', async () => {
    const { fetchPage } = source(2_000);
    await expect(
      readCompleteSet('rows', fetchPage, { pageSize: 1_000, ceiling: 2_000 }),
    ).resolves.toHaveLength(2_000);
  });

  it('cannot spin forever against a source that ignores the cursor', async () => {
    const stuck = jest.fn(() =>
      Promise.resolve(Array.from({ length: 100 }, (_, i) => row(i))),
    );
    await expect(
      readCompleteSet('rows', stuck, { pageSize: 100, ceiling: 500 }),
    ).rejects.toBeInstanceOf(DomainException);
    expect(stuck.mock.calls.length).toBeLessThanOrEqual(6);
  });
});
