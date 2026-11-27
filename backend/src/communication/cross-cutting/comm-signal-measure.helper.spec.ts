import { COMM_SIGNAL_CATALOGUE } from './comm-signal-catalogue';
import { measureCommOutboxSignals } from './comm-signal-measure.helper';

const NOW = new Date('2026-11-18T10:00:00Z');
const threshold = (id: string) =>
  COMM_SIGNAL_CATALOGUE.find((s) => s.id === id)!.threshold;

function prismaWith(ages: Array<unknown>) {
  const $queryRaw = jest.fn();
  for (const a of ages) {
    $queryRaw.mockResolvedValueOnce(a === 'empty' ? [] : [{ age_seconds: a }]);
  }
  return { $queryRaw };
}
const byId = (
  readings: Awaited<ReturnType<typeof measureCommOutboxSignals>>,
  id: string,
) => readings.find((r) => r.id === id)!;

describe('measureCommOutboxSignals', () => {
  it('measures outbox and indeterminate ages and fires only past each threshold', async () => {
    const prisma = prismaWith([
      threshold('COMM-SIG-OUTBOX-AGE') + 1,
      threshold('COMM-SIG-INDETERMINATE-PAID') - 1,
      '12', // pg may return the float8 as a string
    ]);
    const out = await measureCommOutboxSignals(prisma as never, NOW);
    expect(byId(out, 'COMM-SIG-OUTBOX-AGE').status).toBe('firing');
    expect(byId(out, 'COMM-SIG-INDETERMINATE-PAID').status).toBe('ok');
    expect(byId(out, 'COMM-SIG-INDETERMINATE-UNPAID')).toMatchObject({
      status: 'ok',
      value: 12,
    });
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(3);
  });

  it('reads an empty outbox as zero age (nothing waiting), not unknown', async () => {
    const prisma = prismaWith(['empty', null, 'empty']);
    const out = await measureCommOutboxSignals(prisma as never, NOW);
    for (const id of [
      'COMM-SIG-OUTBOX-AGE',
      'COMM-SIG-INDETERMINATE-PAID',
      'COMM-SIG-INDETERMINATE-UNPAID',
    ]) {
      expect(byId(out, id)).toMatchObject({ status: 'ok', value: 0 });
    }
  });

  it('keeps the untriaged-report signal unknown because no calendar source is admitted', async () => {
    const out = await measureCommOutboxSignals(
      prismaWith([0, 0, 0]) as never,
      NOW,
    );
    expect(byId(out, 'COMM-SIG-UNTRIAGED-REPORTS')).toMatchObject({
      status: 'unknown',
      value: null,
    });
  });

  it('binds the clock and only the paid channel list in the queries', async () => {
    const prisma = prismaWith([0, 0, 0]);
    await measureCommOutboxSignals(prisma as never, NOW);
    const sqls = prisma.$queryRaw.mock.calls.map(
      (c) => c[0] as { values: unknown[]; sql: string },
    );
    expect(sqls[0].values).toContain(NOW);
    expect(sqls[1].values).toContain('sms');
    expect(sqls[2].sql).toContain('NOT IN');
  });
});
