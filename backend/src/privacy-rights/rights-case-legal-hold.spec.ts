import { Logger, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { RightsCaseDecisionService } from './rights-case-decision.service';
import { RightsCaseFulfilmentService } from './rights-case-fulfilment.service';
import { PrivacyActor } from './privacy-rights-scope.helper';
import { RightsStore } from './rights-case-policy.helper';

/**
 * Feature 83 FR-013 / US-83.8 / US-83.11 (BP-DATA-SUBJECT-RIGHTS-001): the
 * decision plan and the work-item completion step read the legal-hold register
 * themselves. The request list can add a hold but can never leave one out.
 *
 * The register double evaluates the `where` and `orderBy` it is given, so
 * dropping a predicate lets a row through and dropping the order returns the
 * rows as stored. The transaction double behaves like
 * PostgreSQL after a failed statement: everything is refused until a nested
 * transaction (savepoint) rolls back.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const OTHER_SCHOOL = '55555555-5555-4555-8555-555555555555';
const SUBJECT = '66666666-6666-4666-8666-666666666666';
const OTHER_SUBJECT = '77777777-7777-4777-8777-777777777777';
const PROFILE = '88888888-8888-4888-8888-888888888888';
const EARLIER = '99999999-9999-4999-8999-999999999999';
const HOLD = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const FOREIGN_HOLD = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const RELEASED_HOLD = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const EXPIRED_HOLD = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const ERASABLE = [
  'DATABASE',
  'AUTH',
  'STORAGE',
  'SEARCH',
  'CACHE',
  'DEVICE',
  'PROVIDER',
  'BACKUP',
];

const actor: PrivacyActor = {
  tenantId: TENANT,
  userId: '44444444-4444-4444-8444-444444444444',
  scope: { tenantWide: true, organizationIds: [] },
};

interface Hold {
  id: string;
  tenant_id: string;
  organization_id: string;
  subject_ref: string;
  released_at: Date | null;
  expires_at: Date | null;
  created_at: Date;
}

function hold(over: Partial<Hold> = {}): Hold {
  return {
    id: HOLD,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    subject_ref: SUBJECT,
    released_at: null,
    expires_at: null,
    created_at: new Date('2026-06-01T00:00:00Z'),
    ...over,
  };
}

/** A row older than `hold()`, so it wins whenever nothing filters it out. */
function older(over: Partial<Hold>): Hold {
  return hold({
    id: FOREIGN_HOLD,
    created_at: new Date('2026-01-01T00:00:00Z'),
    ...over,
  });
}

interface RegisterWhere {
  tenant_id?: string;
  organization_id?: string;
  subject_ref?: string | { in: string[] };
  released_at?: null;
  OR?: Array<{ expires_at: null | { gt: Date } }>;
}

function matches(row: Hold, where: RegisterWhere): boolean {
  const ref = where.subject_ref;
  return (
    (where.tenant_id === undefined || row.tenant_id === where.tenant_id) &&
    (where.organization_id === undefined ||
      row.organization_id === where.organization_id) &&
    (ref === undefined ||
      (typeof ref === 'string'
        ? row.subject_ref === ref
        : ref.in.includes(row.subject_ref))) &&
    (where.released_at === undefined || row.released_at === null) &&
    (where.OR === undefined ||
      where.OR.some((o) =>
        o.expires_at === null
          ? row.expires_at === null
          : row.expires_at !== null && row.expires_at > o.expires_at.gt,
      ))
  );
}

type RegisterOrder = Array<{ created_at?: 'asc'; id?: 'asc' }>;

/** Ascending on the listed columns only; no order keeps the stored order. */
function ordered(rows: Hold[], orderBy: RegisterOrder = []): Hold[] {
  const key = (row: Hold, column: string) =>
    column === 'id' ? row.id : row.created_at.toISOString();
  return [...rows].sort((a, b) => {
    for (const column of orderBy.flatMap((o) => Object.keys(o))) {
      const by = key(a, column).localeCompare(key(b, column));
      if (by !== 0) return by;
    }
    return 0;
  });
}

interface Learner {
  id: string;
  tenant_id: string;
  profile_id: string | null;
}

interface LearnerWhere {
  tenant_id?: string;
  profile_id?: { in: string[] };
  OR?: Array<{ id?: string; profile_id?: string }>;
}

function learnerMatches(row: Learner, where: LearnerWhere): boolean {
  return (
    (where.tenant_id === undefined || row.tenant_id === where.tenant_id) &&
    (where.profile_id === undefined ||
      (row.profile_id !== null &&
        where.profile_id.in.includes(row.profile_id))) &&
    (where.OR === undefined ||
      where.OR.some((o) => row.id === o.id || row.profile_id === o.profile_id))
  );
}

interface PlannedRow {
  store: string;
  state: string;
  lawful_exception_ref: string | null;
}

/** The service as Nest builds it, over the Prisma double. */
async function build<T>(service: Type<T>, prisma: object): Promise<T> {
  const testing = await Test.createTestingModule({
    providers: [service, { provide: PrismaService, useValue: prisma }],
  }).compile();
  return testing.get(service);
}

interface Setup {
  caseRow?: Record<string, unknown>;
  holds?: Hold[];
  learners?: Learner[];
  item?: Record<string, unknown>;
  unreadable?: boolean;
}

function database(setup: Setup = {}) {
  const caseRow = {
    id: 'c1',
    status: 'IDENTITY_VERIFIED',
    case_type: 'ERASURE',
    version: 1,
    organization_id: SCHOOL,
    subject_ref: SUBJECT,
    decision: null,
    ...setup.caseRow,
  };
  const log: string[] = [];
  let aborted = false;
  const run = <T>(name: string, value: T) => {
    if (aborted) throw new Error('current transaction is aborted');
    log.push(name);
    return Promise.resolve(value);
  };
  const tx = {
    $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) => {
      try {
        return await fn(tx);
      } catch (err) {
        aborted = false;
        throw err;
      }
    }),
    privacy_legal_holds: {
      findFirst: jest.fn(
        async (args: { where: RegisterWhere; orderBy?: RegisterOrder }) => {
          if (setup.unreadable) {
            aborted = true;
            throw new Error('permission denied for table privacy_legal_holds');
          }
          const found = (setup.holds ?? []).filter((row) =>
            matches(row, args.where),
          );
          return run('register.read', ordered(found, args.orderBy)[0] ?? null);
        },
      ),
    },
    students: {
      findMany: jest.fn((args: { where: LearnerWhere; take?: number }) =>
        run(
          'students.read',
          (setup.learners ?? [])
            .filter((l) => learnerMatches(l, args.where))
            .slice(0, args.take),
        ),
      ),
    },
    rights_cases: {
      findFirst: jest.fn((_args: { where: Record<string, unknown> }) =>
        run<Record<string, unknown> | null>('case.read', caseRow),
      ),
      updateMany: jest.fn((_args: { data: Record<string, unknown> }) =>
        run('case.write', { count: 1 }),
      ),
      findFirstOrThrow: jest.fn(() => run('case.view', { id: 'c1' })),
    },
    rights_work_items: {
      upsert: jest.fn((_args: { create: PlannedRow }) => run('item.plan', {})),
      findFirst: jest.fn(() =>
        run('item.read', {
          id: 'w1',
          state: 'PENDING',
          retries: 0,
          attempt_ids: [],
          ...setup.item,
        }),
      ),
      updateMany: jest.fn((_args: { data: Record<string, unknown> }) =>
        run('item.write', { count: 1 }),
      ),
    },
    audit_logs: {
      create: jest.fn((_args: { data: Record<string, unknown> }) =>
        run('audit.write', {}),
      ),
    },
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, tx, log };
}

/** Runs the decision and returns the planned items as store -> [state, basis]. */
async function plan(
  setup: Setup,
  dto: Record<string, unknown> = {},
): Promise<Record<string, [string, string | null]>> {
  const { prisma, tx } = database(setup);
  const decisions = await build(RightsCaseDecisionService, prisma);
  await decisions.decide(actor, 'c1', {
    expected_version: 1,
    decision: 'GRANTED',
    reason: 'r',
    ...dto,
  });
  return Object.fromEntries(
    tx.rights_work_items.upsert.mock.calls.map(([{ create }]) => [
      create.store,
      [create.state, create.lawful_exception_ref],
    ]),
  );
}

function every(stores: string[], state: string, basis: string | null) {
  return Object.fromEntries(stores.map((s) => [s, [state, basis]]));
}

/** An erasure plan with every erasable store excepted on `basis`. */
function allExcepted(basis: string) {
  return {
    ...every(ERASABLE, 'EXCEPTED', basis),
    TOMBSTONE: ['PENDING', null],
  };
}

const nothingExcepted = every([...ERASABLE, 'TOMBSTONE'], 'PENDING', null);

async function attempt(
  setup: Setup,
  store: RightsStore = 'DATABASE',
  outcome: 'DONE' | 'FAILED' = 'DONE',
) {
  const db = database({
    ...setup,
    caseRow: { status: 'FULFILLING', ...setup.caseRow },
  });
  const items = await build(RightsCaseFulfilmentService, db.prisma);
  const result = await items.recordAttempt(actor, 'c1', store, {
    attempt_id: 'a1',
    outcome,
  });
  return { ...db, result };
}

describe('AC1 a hold in force excepts every erasable store without being listed', () => {
  it('uses the register row id as the basis of every store except the tombstone', async () => {
    await expect(plan({ holds: [hold()] })).resolves.toEqual(allExcepted(HOLD));
  });

  it('reaches a case keyed on the profile id when the hold names the learner record', async () => {
    await expect(
      plan({
        caseRow: { subject_ref: PROFILE },
        learners: [{ id: SUBJECT, tenant_id: TENANT, profile_id: PROFILE }],
        holds: [hold()],
      }),
    ).resolves.toEqual(allExcepted(HOLD));
  });

  it('reaches a case keyed on the learner record when the hold names the profile id', async () => {
    await expect(
      plan({
        learners: [{ id: SUBJECT, tenant_id: TENANT, profile_id: PROFILE }],
        holds: [hold({ subject_ref: PROFILE })],
      }),
    ).resolves.toEqual(allExcepted(HOLD));
  });

  it('applies the hold of any school of the tenant to a case filed at tenant level', async () => {
    await expect(
      plan({ caseRow: { organization_id: null }, holds: [hold()] }),
    ).resolves.toEqual(allExcepted(HOLD));
  });
});

describe('AC2 only a hold in force excepts; the request list can only add', () => {
  const released = older({
    id: RELEASED_HOLD,
    released_at: new Date('2026-02-01T00:00:00Z'),
  });
  const expired = older({
    id: EXPIRED_HOLD,
    expires_at: new Date('2001-01-01T00:00:00Z'),
  });
  const stillRunning = hold({ expires_at: new Date('2999-01-01T00:00:00Z') });

  it('passes over a released hold for the one still in force', async () => {
    await expect(plan({ holds: [released, stillRunning] })).resolves.toEqual(
      allExcepted(HOLD),
    );
  });

  it('passes over an expired hold for the one still in force', async () => {
    await expect(plan({ holds: [expired, stillRunning] })).resolves.toEqual(
      allExcepted(HOLD),
    );
  });

  it('excepts only the requested store when every register row has lapsed', async () => {
    await expect(
      plan(
        { holds: [released, expired] },
        { holds: [{ store: 'BACKUP', basis_ref: 'retention:v1' }] },
      ),
    ).resolves.toEqual({
      ...nothingExcepted,
      BACKUP: ['EXCEPTED', 'retention:v1'],
    });
  });

  it('keeps every register exception when the request lists one store', async () => {
    await expect(
      plan(
        { holds: [hold()] },
        { holds: [{ store: 'BACKUP', basis_ref: 'retention:v1' }] },
      ),
    ).resolves.toEqual(allExcepted(HOLD));
  });

  it('adds a requested hold on a store the register does not except', async () => {
    await expect(
      plan(
        { caseRow: { case_type: 'ACCESS' }, holds: [hold()] },
        { holds: [{ store: 'TOMBSTONE', basis_ref: 'retention:v1' }] },
      ),
    ).resolves.toEqual({
      ...every(ERASABLE, 'EXCEPTED', HOLD),
      TOMBSTONE: ['EXCEPTED', 'retention:v1'],
    });
  });
});

describe('AC3 a hold outside the case subject, school or tenant has no effect', () => {
  it.each([
    ['another subject', { subject_ref: OTHER_SUBJECT }],
    ['another school', { organization_id: OTHER_SCHOOL }],
    ['another tenant', { tenant_id: OTHER_TENANT }],
  ])('ignores the hold of %s', async (_label, over) => {
    await expect(plan({ holds: [older(over), hold()] })).resolves.toEqual(
      allExcepted(HOLD),
    );
    await expect(plan({ holds: [older(over)] })).resolves.toEqual(
      nothingExcepted,
    );
  });

  it('does not follow a learner record of another tenant to its profile', async () => {
    await expect(
      plan({
        caseRow: { subject_ref: PROFILE },
        learners: [
          { id: SUBJECT, tenant_id: OTHER_TENANT, profile_id: PROFILE },
        ],
        holds: [hold()],
      }),
    ).resolves.toEqual(nothingExcepted);
  });
});

describe('AC4 an access case lists the held stores as excepted', () => {
  it('lists requested and unrequested held stores, none of them pending', async () => {
    await expect(
      plan(
        { caseRow: { case_type: 'ACCESS' }, holds: [hold()] },
        { stores: ['DATABASE'] },
      ),
    ).resolves.toEqual(every(ERASABLE, 'EXCEPTED', HOLD));
  });
});

describe('AC5 a hold published after the decision stops a destructive item', () => {
  it.each([
    ['PENDING', 'DONE'],
    ['PENDING', 'FAILED'],
    ['FAILED', 'DONE'],
  ] as const)(
    'turns a %s item reported %s into an excepted one with the basis',
    async (state, outcome) => {
      const { tx, result } = await attempt(
        { holds: [hold()], item: { state } },
        'DATABASE',
        outcome,
      );
      expect(result).toEqual({
        store: 'DATABASE',
        state: 'EXCEPTED',
        retries: 0,
        changed: true,
      });
      expect(tx.rights_work_items.updateMany.mock.calls[0][0]).toMatchObject({
        where: { id: 'w1', tenant_id: TENANT, case_id: 'c1', state },
        data: {
          state: 'EXCEPTED',
          lawful_exception_ref: HOLD,
          attempt_ids: ['a1'],
        },
      });
      expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
        action: 'privacy.rights_work_item.attempted',
        changes: {
          store: 'DATABASE',
          state: 'EXCEPTED',
          reported_outcome: outcome,
          lawful_exception_ref: HOLD,
        },
      });
    },
  );

  it('reads the register and writes the item in the same transaction', async () => {
    const { prisma, log } = await attempt({ holds: [hold()] });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(log.indexOf('register.read')).toBeGreaterThanOrEqual(0);
    expect(log.indexOf('register.read')).toBeLessThan(
      log.indexOf('item.write'),
    );
  });

  it.each<[string, Setup, RightsStore]>([
    ['the tombstone', { holds: [hold()] }, 'TOMBSTONE'],
    [
      'a non-erasure item',
      { holds: [hold()], caseRow: { case_type: 'ACCESS' } },
      'DATABASE',
    ],
    ['an erasure item with no hold', {}, 'DATABASE'],
  ])('still completes %s', async (_label, setup, store) => {
    const { tx, result } = await attempt(setup, store);
    expect(result).toMatchObject({ state: 'DONE', changed: true });
    expect(
      tx.rights_work_items.updateMany.mock.calls[0][0].data,
    ).not.toHaveProperty('lawful_exception_ref');
  });

  it.each([
    ['a replayed attempt', { state: 'FAILED', attempt_ids: ['a1'] }],
    ['a completed item', { state: 'DONE' }],
  ])('writes nothing for %s', async (_label, item) => {
    const { tx, result } = await attempt({ holds: [hold()], item });
    expect(result).toMatchObject({ state: item.state, changed: false });
    expect(tx.rights_work_items.updateMany).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});

describe('AC6 no subject reference or an unreadable register is treated as held', () => {
  const noSubject = { caseRow: { status: 'APPEALED', subject_ref: null } };

  it.each([
    ['a case with no subject reference', noSubject],
    ['an unreadable register', { unreadable: true }],
  ] as const)('plans no pending destructive item for %s', async (_l, setup) => {
    await expect(plan(setup)).resolves.toEqual(allExcepted('HOLDS_UNKNOWN'));
  });

  it.each([
    ['a case with no subject reference', { caseRow: { subject_ref: null } }],
    ['an unreadable register', { unreadable: true }],
  ] as const)('excepts the pending item of %s', async (_label, setup) => {
    const { tx, result } = await attempt(setup);
    expect(result).toMatchObject({ state: 'EXCEPTED' });
    expect(tx.rights_work_items.updateMany.mock.calls[0][0].data).toMatchObject(
      { lawful_exception_ref: 'HOLDS_UNKNOWN' },
    );
  });
});

describe('AC1 a hold filed under another learner record of the same person', () => {
  const current = { id: SUBJECT, tenant_id: TENANT, profile_id: PROFILE };
  const earlier = { id: EARLIER, tenant_id: TENANT, profile_id: PROFILE };
  const onEarlier = hold({ subject_ref: EARLIER });

  it('reaches a case keyed on the current record', async () => {
    await expect(
      plan({ learners: [current, earlier], holds: [onEarlier] }),
    ).resolves.toEqual(allExcepted(HOLD));
  });

  it('stops the completion of a destructive item of that case', async () => {
    const { result } = await attempt({
      learners: [current, earlier],
      holds: [onEarlier],
    });
    expect(result).toMatchObject({ state: 'EXCEPTED' });
  });

  it('does not follow an earlier record of another tenant', async () => {
    await expect(
      plan({
        learners: [current, { ...earlier, tenant_id: OTHER_TENANT }],
        holds: [onEarlier],
      }),
    ).resolves.toEqual(nothingExcepted);
  });

  /** `count` learner records of one profile, the current one first. */
  const records = (count: number) => [
    current,
    ...Array.from({ length: count - 1 }, (_, i) => ({
      ...earlier,
      id: `learner-${i}`,
    })),
  ];

  it.each([
    ['the learner record', SUBJECT],
    ['the profile id', PROFILE],
  ])(
    'treats a person whose records may be cut off as held, keyed on %s',
    async (_label, subjectRef) => {
      await expect(
        plan({
          caseRow: { subject_ref: subjectRef },
          learners: records(100),
        }),
      ).resolves.toEqual(allExcepted('HOLDS_UNKNOWN'));
    },
  );

  it('reads every record below the lookup bound', async () => {
    await expect(plan({ learners: records(99) })).resolves.toEqual(
      nothingExcepted,
    );
  });
});

describe('AC5 the completion step reads inside the case and caller scope', () => {
  it.each([
    ['another subject', { subject_ref: OTHER_SUBJECT }],
    ['another school', { organization_id: OTHER_SCHOOL }],
    ['another tenant', { tenant_id: OTHER_TENANT }],
  ])('completes an item despite the hold of %s', async (_label, over) => {
    const { result } = await attempt({ holds: [older(over)] });
    expect(result).toMatchObject({ state: 'DONE', changed: true });
  });

  it('reads the case under the tenant and school of the caller', async () => {
    const { prisma, tx } = database({ caseRow: { status: 'FULFILLING' } });
    const items = await build(RightsCaseFulfilmentService, prisma);
    await items.recordAttempt(
      { ...actor, scope: { tenantWide: false, organizationIds: [SCHOOL] } },
      'c1',
      'DATABASE',
      { attempt_id: 'a1', outcome: 'DONE' },
    );
    // The first read is the service's own case load, the second the hold step's.
    expect(tx.rights_cases.findFirst).toHaveBeenCalledTimes(2);
    expect(tx.rights_cases.findFirst.mock.calls[1][0].where).toEqual({
      id: 'c1',
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL] },
    });
  });

  it('treats a case the hold step cannot read back as held', async () => {
    const db = database({ caseRow: { status: 'FULFILLING' } });
    db.tx.rights_cases.findFirst
      .mockResolvedValueOnce({ case_type: 'ERASURE' })
      .mockResolvedValueOnce(null);
    const items = await build(RightsCaseFulfilmentService, db.prisma);
    await expect(
      items.recordAttempt(actor, 'c1', 'DATABASE', {
        attempt_id: 'a1',
        outcome: 'DONE',
      }),
    ).resolves.toMatchObject({ state: 'EXCEPTED' });
    expect(
      db.tx.rights_work_items.updateMany.mock.calls[0][0].data,
    ).toMatchObject({ lawful_exception_ref: 'HOLDS_UNKNOWN' });
  });
});

describe('AC4 a register hold reaches every case type that plans stores', () => {
  it.each(['CORRECTION', 'RESTRICTION', 'OBJECTION', 'PORTABILITY'])(
    'excepts the held stores of a %s case, asked for or not',
    async (case_type) => {
      await expect(
        plan(
          { caseRow: { case_type }, holds: [hold()] },
          { stores: ['DATABASE'] },
        ),
      ).resolves.toEqual(every(ERASABLE, 'EXCEPTED', HOLD));
    },
  );
});

describe('AC1 the basis among several holds in force is the oldest row', () => {
  const later = hold({
    id: FOREIGN_HOLD,
    created_at: new Date('2026-07-01T00:00:00Z'),
  });

  it('takes the older row although a newer one is stored first', async () => {
    await expect(plan({ holds: [later, hold()] })).resolves.toEqual(
      allExcepted(HOLD),
    );
  });

  it('takes the lower row id when two were created at once', async () => {
    await expect(
      plan({ holds: [hold({ id: FOREIGN_HOLD }), hold()] }),
    ).resolves.toEqual(allExcepted(HOLD));
  });
});

describe('AC6 whatever the failed register read rejects with is held', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each<[string, unknown, string]>([
    ['an error', new TypeError(`no row for ${SUBJECT}`), 'TypeError'],
    ['a null rejection', null, 'object'],
    ['a text rejection', `no row for ${SUBJECT}`, 'string'],
  ])('logs only the kind of %s', async (_label, reason, kind) => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const db = database();
    db.tx.privacy_legal_holds.findFirst.mockRejectedValueOnce(reason);
    const decisions = await build(RightsCaseDecisionService, db.prisma);

    await decisions.decide(actor, 'c1', {
      expected_version: 1,
      decision: 'GRANTED',
      reason: 'r',
    });

    expect(warn.mock.calls).toEqual([
      [`Legal-hold register unreadable: ${kind}`],
    ]);
    expect(
      db.tx.rights_work_items.upsert.mock.calls[0][0].create,
    ).toMatchObject({
      state: 'EXCEPTED',
      lawful_exception_ref: 'HOLDS_UNKNOWN',
    });
  });
});
