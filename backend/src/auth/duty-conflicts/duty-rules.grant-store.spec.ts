import { PendingMigrationException } from '../../common/pending-schema.helper';
import {
  createPrismaGrantStore,
  type DutyConflictRecord,
} from '../principal-grant.store';
import {
  SCHOOL_A,
  SCHOOL_B,
  T1,
  T2,
  TEACHER,
  MemoryGrantStore,
  adminGrant,
  grant,
  liveFor,
  pinClockToNow,
} from '../principal-capabilities.spec-helper';
import { issueHarness } from '../principal-capabilities.issue.spec-helper';
import { injectedPrisma } from './injected-double.spec-helper';

type Pairs = DutyConflictRecord[];
const ISSUE_REVOKE = {
  operation_a: 'access.grant.issue',
  operation_b: 'access.grant.revoke',
};
const READ_REVOKE = {
  operation_a: 'access.grant.read',
  operation_b: 'access.grant.revoke',
};

/** Published versions in force, keyed the way the two SQL reads are bound. */
function client(input: {
  legacy?: Pairs;
  /** Whatever a stored version holds; the reader decides if it is readable. */
  platform?: unknown;
  schools?: Record<string, Pairs>;
}) {
  const seen: { text: string; values: unknown[] }[] = [];
  const $queryRaw = jest.fn(
    (parts: TemplateStringsArray, ...values: unknown[]) => {
      const text = parts.join('?');
      seen.push({ text, values });
      const pairs = text.includes('access_duty_platform_rule_publications')
        ? input.platform
        : input.schools?.[`${String(values[0])}/${String(values[1])}`];
      return Promise.resolve(pairs ? [{ pairs }] : []);
    },
  );
  const access_duty_conflicts = {
    findMany: jest.fn().mockResolvedValue(input.legacy ?? []),
  };
  return { $queryRaw, access_duty_conflicts, seen };
}

/** The service's in-memory grants with the REAL adapter's duty-rule read. */
class RuleStore extends MemoryGrantStore {
  constructor(private readonly db: ReturnType<typeof client>) {
    super([
      adminGrant(),
      grant({ principal_id: TEACHER, operations: ['access.grant.issue'] }),
    ]);
  }
  async dutyConflicts(tenantId: string, organizationId: string | null) {
    const prisma = await injectedPrisma(this.db);
    return createPrismaGrantStore(prisma).dutyConflicts(
      tenantId,
      organizationId,
    );
  }
}

const issueRevoke = async (db: ReturnType<typeof client>) => {
  const store = new RuleStore(db);
  const attempt = issueHarness(store).issue({
    operations: ['access.grant.revoke'],
  });
  return { store, attempt };
};

const CONFLICT = { code: 'ACCESS.GRANT.DUTY_CONFLICT' };

describe('J168 AC3 the grant store applies the version in force', () => {
  pinClockToNow();

  it.each([
    ['platform', { platform: [ISSUE_REVOKE] }],
    ['school', { schools: { [`${T1}/${SCHOOL_A}`]: [ISSUE_REVOKE] } }],
  ])(
    'J168 AC3 refuses a grant giving one person both duties of a %s rule',
    async (_name, rules) => {
      const { store, attempt } = await issueRevoke(client(rules));
      await expect(attempt).rejects.toMatchObject(CONFLICT);
      expect(liveFor(store, TEACHER)).toHaveLength(1);
    },
  );

  it('J168 AC3 with no version in force the grant is issued as before', async () => {
    const { store, attempt } = await issueRevoke(client({}));
    await expect(attempt).resolves.toBeDefined();
    expect(liveFor(store, TEACHER)).toHaveLength(2);
  });

  it('J168 AC3 reads the newest version in force at the database transaction time', async () => {
    const db = client({});
    const store = createPrismaGrantStore(await injectedPrisma(db));
    await store.dutyConflicts(T1, SCHOOL_A);
    expect(db.seen).toHaveLength(2);
    for (const { text } of db.seen) {
      expect(text).toContain('effective_from <= transaction_timestamp()');
      expect(text).toContain('ORDER BY p.version_no DESC');
      expect(text).toContain('LIMIT 1');
    }
    expect(db.seen[0].values).toEqual([]);
    expect(db.seen[1].values).toEqual([T1, SCHOOL_A]);
  });

  it('J168 AC3 a failed rule read fails the issue instead of dropping the rule', async () => {
    const db = client({});
    db.$queryRaw.mockRejectedValue(new Error('relation does not exist'));
    const { store, attempt } = await issueRevoke(db);
    // A missing relation is the pre-migration case: the registered refusal.
    await expect(attempt).rejects.toBeInstanceOf(PendingMigrationException);
    expect(liveFor(store, TEACHER)).toHaveLength(1);
  });

  it.each([
    ['not a list', 'x'],
    ['a pair without both duties', [{ operation_a: 'a' }]],
    ['a null entry', [null]],
  ])('J168 AC3 refuses a stored version that is %s', async (_name, pairs) => {
    const db = client({ platform: pairs });
    const store = createPrismaGrantStore(await injectedPrisma(db));
    await expect(store.dutyConflicts(T1, SCHOOL_A)).rejects.toThrow(
      'duty rule version is unreadable',
    );
  });
});

describe('J168 AC4 school rules only add, and never cross a tenant or school', () => {
  pinClockToNow();

  it('J168 AC4 a school version that omits a platform pair does not weaken it', async () => {
    const { attempt } = await issueRevoke(
      client({
        platform: [ISSUE_REVOKE],
        schools: { [`${T1}/${SCHOOL_A}`]: [] },
      }),
    );
    await expect(attempt).rejects.toMatchObject(CONFLICT);
  });

  it('J168 AC4 returns the union of existing rows, platform and school rules', async () => {
    const other = { operation_a: 'x', operation_b: 'y' };
    const db = client({
      legacy: [other],
      platform: [ISSUE_REVOKE],
      schools: { [`${T1}/${SCHOOL_A}`]: [READ_REVOKE] },
    });
    const store = createPrismaGrantStore(await injectedPrisma(db));
    await expect(store.dutyConflicts(T1, SCHOOL_A)).resolves.toEqual([
      other,
      ISSUE_REVOKE,
      READ_REVOKE,
    ]);
  });

  it.each([
    ['another school', `${T1}/${SCHOOL_B}`],
    ['another tenant', `${T2}/${SCHOOL_A}`],
  ])('J168 AC4 a rule of %s is never applied', async (_name, key) => {
    const { attempt } = await issueRevoke(
      client({ schools: { [key]: [ISSUE_REVOKE] } }),
    );
    await expect(attempt).resolves.toBeDefined();
  });

  it('J168 AC4 a tenant-wide read asks for no school rule', async () => {
    const db = client({ platform: [ISSUE_REVOKE] });
    const store = createPrismaGrantStore(await injectedPrisma(db));
    await expect(store.dutyConflicts(T1, null)).resolves.toEqual([
      ISSUE_REVOKE,
    ]);
    expect(db.seen).toHaveLength(1);
  });
});
