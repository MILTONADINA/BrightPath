import { ErrorCode } from '../common/errors/error-codes';
import { loadEffectivePolicy } from '../subscriptions/lifecycle/saas-lifecycle-store.helper';
import { scheduleFromPolicy } from '../tenancy-lifecycle/tenant-cancellation.helper';

const A = '11111111-1111-4111-8111-111111111111';
const B = '11111111-1111-4111-8111-1111111111bb';
const NOW = new Date('2027-03-01T00:00:00Z');
const day = (n: number) => new Date(NOW.getTime() + n * 86_400_000);

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;
type Order = Record<string, string | { sort: string; nulls?: string }>;

/** Evaluates the small part of the Prisma query language the readers use, so a
 * dropped predicate or ordering changes the answer. */
function matches(row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (key === 'OR')
      return (expected as Where[]).some((branch) => matches(row, branch));
    if (expected === null || typeof expected !== 'object')
      return row[key] === expected;
    const range = expected as { lte?: Date; gt?: Date };
    const value = row[key] as Date | null;
    if (value === null) return false;
    return (
      (range.lte === undefined || value <= range.lte) &&
      (range.gt === undefined || value > range.gt)
    );
  });
}

function ordered(rows: Row[], orderBy: Order[]): Row[] {
  return [...rows].sort((left, right) => {
    for (const clause of orderBy) {
      const [key, how] = Object.entries(clause)[0];
      const direction = typeof how === 'string' ? how : how.sort;
      const a = left[key] as string | number | Date | null;
      const b = right[key] as string | number | Date | null;
      if (a === b || (a instanceof Date && +a === +(b as Date))) continue;
      // PostgreSQL puts NULLs last ascending and first descending by default.
      const nullsLast =
        typeof how !== 'string' && how.nulls
          ? how.nulls === 'last'
          : direction === 'asc';
      if (a === null) return nullsLast ? 1 : -1;
      if (b === null) return nullsLast ? -1 : 1;
      return (a < b ? -1 : 1) * (direction === 'asc' ? 1 : -1);
    }
    return 0;
  });
}

const saas = (tenant: string | null, version: number, effective: Date) => ({
  id: `${tenant ?? 'platform'}-${version}`,
  tenant_id: tenant,
  policy_version: version,
  effective_at: effective,
  grace_period_hours: version,
  skew_tolerance_seconds: 0,
  outage_rule: null,
  allows_immediate_cancel: false,
  minimum_rights: [],
});

const subscriptionTx = (rows: Row[]) =>
  ({
    subscription_policies: {
      findMany: (args: { where: Where; orderBy: Order[]; take: number }) =>
        Promise.resolve(
          ordered(
            rows.filter((row) => matches(row, args.where)),
            args.orderBy,
          ).slice(0, args.take),
        ),
    },
  }) as never;

describe('INV-AUTHZ-565 subscription policy in force', () => {
  const newerDefaults = Array.from({ length: 25 }, (_, i) =>
    saas(null, i + 1, day(-20 + i / 10)),
  );

  it('keeps a tenant version however many newer defaults exist', async () => {
    const tx = subscriptionTx([saas(A, 7, day(-90)), ...newerDefaults]);
    await expect(loadEffectivePolicy(tx, A, NOW)).resolves.toMatchObject({
      id: `${A}-7`,
    });
  });

  it('takes the newest default for a tenant without its own version', async () => {
    const tx = subscriptionTx([saas(A, 7, day(-90)), ...newerDefaults]);
    await expect(loadEffectivePolicy(tx, B, NOW)).resolves.toMatchObject({
      id: 'platform-25',
    });
  });

  it('ignores a version that is not yet effective', async () => {
    const tx = subscriptionTx([saas(A, 1, day(-1)), saas(A, 2, day(1))]);
    await expect(loadEffectivePolicy(tx, A, NOW)).resolves.toMatchObject({
      id: `${A}-1`,
    });
  });

  it('has no policy when none is in force', async () => {
    const tx = subscriptionTx([saas(A, 1, day(1)), saas(B, 1, day(-1))]);
    await expect(loadEffectivePolicy(tx, A, NOW)).resolves.toBeNull();
  });
});

const cancellation = (overrides: Row) => ({
  id: 'policy',
  tenant_id: A,
  version: 1,
  state: 'approved',
  valid_from: day(-10),
  valid_to: null,
  notice_period_days: 3,
  appeal_period_days: 2,
  reactivation_window_days: 5,
  retained_paths: ['export'],
  ...overrides,
});

const schedule = (rows: Row[]) =>
  scheduleFromPolicy(
    {
      tenant_cancellation_policies: {
        findFirst: (args: { where: Where }) =>
          Promise.resolve(rows.find((row) => matches(row, args.where)) ?? null),
      },
    } as never,
    A,
    1,
    NOW,
    NOW,
  );

describe('INV-AUTHZ-565 cancellation policy in force', () => {
  it('schedules from the version in force', async () => {
    await expect(schedule([cancellation({})])).resolves.toMatchObject({
      policyId: 'policy',
      noticeEndsAt: day(3),
    });
  });

  it('refuses a superseded version, and keeps it until the later one is effective', async () => {
    const later = (valid_from: Date) =>
      cancellation({ id: 'later', version: 2, valid_from });
    await expect(
      schedule([cancellation({}), later(day(-1))]),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.TENANT_CANCELLATION_POLICY_UNAVAILABLE },
    });
    await expect(
      schedule([later(day(1)), cancellation({})]),
    ).resolves.toMatchObject({ policyId: 'policy' });
  });

  it.each([
    ['a draft', { state: 'draft' }],
    ['not yet effective', { valid_from: day(1) }],
    ['past its window', { valid_to: day(-1) }],
    ["another tenant's", { tenant_id: B }],
    ['another version', { version: 2 }],
  ])('refuses %s', async (_name, overrides) => {
    await expect(schedule([cancellation(overrides)])).rejects.toMatchObject({
      response: { code: ErrorCode.TENANT_CANCELLATION_POLICY_UNAVAILABLE },
    });
  });
});
