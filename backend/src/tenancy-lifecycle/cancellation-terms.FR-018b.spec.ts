import { CancellationTermsService } from './cancellation-terms.service';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import { CancellationTermsController } from './cancellation-terms.controller';

type Row = Record<string, any>;
const matches = (row: Row, where: Row): boolean =>
  Object.entries(where).every(([key, value]) => {
    if (key === 'OR')
      return (value as Row[]).some((part) => matches(row, part));
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      if ('gt' in value) return row[key] !== null && row[key] > value.gt;
      if ('gte' in value) return row[key] !== null && row[key] >= value.gte;
    }
    return (row[key] ?? null) === value;
  });

function fakePrisma() {
  const rows: Row[] = [];
  const find = (args: Row) =>
    rows
      .filter((row) => matches(row, args.where))
      .sort((a, b) => b.version - a.version);
  const db: Row = {
    rows,
    tenants: { findUnique: async () => ({ id: 't-1' }) },
    audit_logs: { create: jest.fn() },
    $executeRaw: jest.fn(),
    tenant_cancellation_policies: {
      findFirst: async (args: Row) => find(args)[0] ?? null,
      findFirstOrThrow: async (args: Row) => find(args)[0],
      create: async ({ data }: Row) => {
        const row = {
          id: `p-${rows.length + 1}`,
          valid_to: null,
          approved_by: null,
          ...data,
        };
        rows.push(row);
        return row;
      },
      updateMany: async ({ where, data }: Row) => {
        const hit = rows.filter((row) => matches(row, where));
        hit.forEach((row) => Object.assign(row, data));
        return { count: hit.length };
      },
    },
  };
  db.$transaction = async (work: (tx: Row) => unknown) => work(db);
  return db;
}

const draft = (intent_id: string, notice: number) => ({
  intent_id,
  notice_period_days: notice,
  appeal_period_days: 4,
  reactivation_window_days: 40,
  retained_paths: ['export'],
  source_ref: 'memo',
  effective_from: '2026-01-01T00:00:00.000Z',
});
const current = (db: Row, now: Date) =>
  db.rows.filter(
    (row: Row) =>
      row.state === 'approved' &&
      row.valid_from <= now &&
      (row.valid_to === null || row.valid_to > now),
  );

const allow = () => Promise.resolve();

describe('cancellation terms (feature 36 FR-018b)', () => {
  const t0 = new Date('2026-06-01T00:00:00Z');
  const t1 = new Date('2026-07-01T00:00:00Z');

  it('needs another person, the version read, and keeps one current version', async () => {
    const db = fakePrisma();
    const service = new CancellationTermsService(db as never);
    const v1 = await service.draft('author', 't-1', draft('a', 10), allow);
    await expect(
      service.publish('author', 't-1', v1.id, 1, allow, t0),
    ).rejects.toThrow('Another person');
    await expect(
      service.publish('second', 't-1', v1.id, 2, allow, t0),
    ).rejects.toThrow('changed since');
    await service.publish('second', 't-1', v1.id, 1, allow, t0);
    expect(current(db, t0).map((row: Row) => row.version)).toEqual([1]);

    const v2 = await service.draft('author', 't-1', draft('b', 20), allow);
    await service.publish('second', 't-1', v2.id, 2, allow, t1);
    expect(current(db, t1).map((row: Row) => row.version)).toEqual([2]);
    expect(db.rows[0]).toMatchObject({ notice_period_days: 10, valid_to: t1 });
  });

  it('refuses a stale draft and replays one intent once', async () => {
    const db = fakePrisma();
    const service = new CancellationTermsService(db as never);
    const v1 = await service.draft('author', 't-1', draft('a', 10), allow);
    await service.draft('author', 't-1', draft('a', 10), allow);
    expect(db.rows).toHaveLength(1);
    await expect(
      service.draft('author', 't-1', draft('a', 11), allow),
    ).rejects.toThrow('IDEMPOTENCY_KEY_REUSED');
    await service.draft('author', 't-1', draft('b', 12), allow);
    await expect(
      service.publish('second', 't-1', v1.id, 1, allow, t0),
    ).rejects.toThrow('changed since');
  });

  it('writes nothing for an operator without the duty', async () => {
    const refuse = jest.fn().mockRejectedValue(new Error('not granted'));
    const service = { draft: jest.fn(), publish: jest.fn() };
    const controller = new CancellationTermsController(
      { assert: refuse } as unknown as TenancyLifecycleAuthority,
      service as never,
    );
    const req = { user: { id: 'op' } } as never;
    await expect(controller.draft('t-1', draft('a', 1), req)).rejects.toThrow();
    await expect(
      controller.publish('t-1', 'p-1', { reviewed_version: 1 }, req),
    ).rejects.toThrow();
    expect(service.draft).not.toHaveBeenCalled();
    expect(service.publish).not.toHaveBeenCalled();
  });
});
