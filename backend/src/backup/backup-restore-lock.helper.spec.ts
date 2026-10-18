import { BadRequestException } from '@nestjs/common';
import { lockRestoreParents } from './backup-restore-lock.helper';

const sqlText = (q: unknown): string => {
  const o = q as { strings?: string[]; sql?: string; text?: string };
  return [
    Array.isArray(o?.strings) ? o.strings.join(' ') : '',
    typeof o?.sql === 'string' ? o.sql : '',
    typeof o?.text === 'string' ? o.text : '',
  ].join(' ');
};
const sqlValues = (q: unknown): unknown[] =>
  ((q as { values?: unknown[] })?.values ?? []) as unknown[];

describe('lockRestoreParents', () => {
  const makeTx = () => ({ $queryRaw: jest.fn().mockResolvedValue([]) });

  it('R-F0649: takes FOR UPDATE on every target parent, tenant-scoped', async () => {
    const tx = makeTx();
    await lockRestoreParents(tx, 'tenant-under-test', ['subjects', 'terms']);

    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    const texts = tx.$queryRaw.mock.calls.map((c) => sqlText(c[0]));
    expect(texts.length).toBe(2);
    for (const t of texts) {
      expect(t).toMatch(/FOR UPDATE/);
      expect(t).toMatch(/tenant_id/);
    }
    expect(texts.join(' ')).toMatch(/public\.subjects/);
    expect(texts.join(' ')).toMatch(/public\.terms/);
    // Tagged tenant: an unscoped lock could not coincidentally pass.
    for (const c of tx.$queryRaw.mock.calls) {
      expect(sqlValues(c[0])).toContain('tenant-under-test');
    }
  });

  it('locks parents in a deterministic order so two restores queue, not deadlock', async () => {
    const a = makeTx();
    const b = makeTx();
    await lockRestoreParents(a, 't1', ['subjects', 'academic_years', 'terms']);
    await lockRestoreParents(b, 't1', ['terms', 'subjects', 'academic_years']);

    const order = (tx: ReturnType<typeof makeTx>) =>
      tx.$queryRaw.mock.calls.map(
        (c) => /public\.(\w+)/.exec(sqlText(c[0]))?.[1],
      );
    expect(order(a)).toEqual(['academic_years', 'subjects', 'terms']);
    expect(order(a)).toEqual(order(b));
  });

  it('fails closed when the client cannot issue raw SQL', async () => {
    await expect(
      lockRestoreParents({}, 't1', ['subjects']),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('fails closed on a table that is not a lockable restore target', async () => {
    const tx = makeTx();
    await expect(lockRestoreParents(tx, 't1', ['students'])).rejects.toThrow(
      /not a lockable restore target/,
    );
  });

  it('P-noop: locks nothing when there is nothing to restore', async () => {
    const tx = makeTx();
    await expect(lockRestoreParents(tx, 't1', [])).resolves.toBeUndefined();
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('P-all-targets: every restorable table is lockable', async () => {
    const tx = makeTx();
    await expect(
      lockRestoreParents(tx, 't1', [
        'departments',
        'academic_years',
        'terms',
        'subjects',
      ]),
    ).resolves.toBeUndefined();
    expect(tx.$queryRaw).toHaveBeenCalledTimes(4);
  });
});
