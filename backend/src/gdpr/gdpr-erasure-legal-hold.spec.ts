/**
 * Feature 83 FR-013: a legal hold wins over erasure. The shipped
 * GdprErasureService runs over an in-memory register and identity rows that
 * apply each filter and refuse one they do not understand, so a changed query
 * cannot pass by being ignored. The replayed-chain proof is
 * gdpr-erasure-legal-hold.repo-contract.test.ts.
 */
import { Logger, HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { filterException } from '../common/filters/error-envelope.fixture';
import { PrismaService } from '../prisma/prisma.service';
import { GdprErasureService } from './gdpr-erasure.service';
import { rightsCaseDedupeKey } from '../privacy-rights/rights-case-policy.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '33333333-3333-4333-8333-333333333333';
const ADMIN = '22222222-2222-4222-8222-222222222222';
const SUBJECT = '55555555-5555-4555-8555-555555555555';
const SOMEONE = '66666666-6666-4666-8666-666666666666';
const LEARNER = '77777777-7777-4777-8777-777777777777';
const STAFF = '88888888-8888-4888-8888-888888888888';
const GUARDIAN = '99999999-9999-4999-8999-999999999999';
const SCHOOL = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SECOND_SCHOOL = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SIBLING = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const CASE_ID = '00000000-0000-4000-8000-0000000000ca';

const HELD = 'RIGHTS.ERASURE.LEGAL_HOLD';
const UNREADABLE = 'RIGHTS.ERASURE.LEGAL_HOLD_UNREADABLE';
const SECRET = {
  ground: 'GROUND-court-order-771',
  authority: 'AUTHORITY-high-court',
};
const PAST = new Date('2020-01-01T00:00:00Z');
const FUTURE = new Date('2099-01-01T00:00:00Z');

type Row = Record<string, unknown>;
type Query = { where?: Row; select?: Record<string, boolean> };

const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const noRows = (): Row[] => [];
type GrantSchool = { organization_id: string | null };
const noGrants = (): GrantSchool[] => [];
/** A school column, which a case or profile may leave empty. */
const nullable = (school: string | null): string | null => school;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR' && Array.isArray(cond))
      return cond.some((arm) => isRow(arm) && matches(row, arm));
    const value = row[key];
    if (cond === null) return value === null || value === undefined;
    if (!isRow(cond)) return value === cond;
    const [[op, operand], ...more] = Object.entries(cond);
    if (more.length === 0 && op === 'in' && Array.isArray(operand))
      return operand.includes(value);
    if (more.length === 0 && op === 'gt' && operand instanceof Date)
      return value instanceof Date && value > operand;
    throw new Error(`unsupported filter on ${key}.${op}`);
  });
}

function reader(rows: Row[]) {
  const find = ({ where = {}, select }: Query) => {
    const hits = rows.filter((row) => matches(row, where));
    return Promise.resolve(
      hits.map((row) =>
        select
          ? Object.fromEntries(Object.keys(select).map((k) => [k, row[k]]))
          : { ...row },
      ),
    );
  };
  return {
    findMany: jest.fn(find),
    findFirst: jest.fn((query: Query) =>
      find(query).then((hits) => hits[0] ?? null),
    ),
  };
}

const effect = (count = 1) => jest.fn().mockResolvedValue({ count });

/** One learner of SCHOOL under an approved case; nobody is held yet. */
function world() {
  const data = {
    cases: [
      {
        id: CASE_ID,
        tenant_id: TENANT,
        organization_id: nullable(SCHOOL),
        case_type: 'ERASURE',
        status: 'FULFILLING',
        decision: 'GRANTED',
        dedupe_key: 'keyed-by-subject-ref',
        subject_ref: SUBJECT,
      },
    ],
    students: [
      {
        id: LEARNER,
        tenant_id: TENANT,
        profile_id: SUBJECT,
        organization_id: SCHOOL,
        deleted_at: null,
      },
    ],
    staff: noRows(),
    guardians: noRows(),
    roles: noRows(),
    profiles: [
      {
        id: SUBJECT,
        tenant_id: TENANT,
        organization_id: nullable(SCHOOL),
      },
    ],
    visits: noRows(),
    holds: noRows(),
    completions: noRows(),
    grants: noGrants(),
  };
  const register = reader(data.holds);
  const effects = {
    rolesDeleted: effect(),
    studentsWritten: effect(),
    profilesWritten: effect(),
    notificationsDeleted: effect(0),
    completionWritten: jest.fn().mockResolvedValue({}),
  };
  const answerQuery = (q: { sql: string }): Promise<unknown[]> =>
    Promise.resolve(
      q.sql.includes('authority_generations')
        ? [{ generation: 1n }]
        : q.sql.includes('DISTINCT g.organization_id')
          ? data.grants
          : q.sql.includes('access_grants')
            ? []
            : [{ id: SUBJECT }],
    );
  const tx = {
    privacy_legal_holds: register,
    // No approver nomination is held, so erasure's nomination ending is a no-op.
    access_grants: reader(noRows()),
    rights_cases: reader(data.cases),
    students: {
      ...reader(data.students),
      updateMany: effects.studentsWritten,
    },
    staff: reader(data.staff),
    guardians: reader(data.guardians),
    clinic_visits: {
      ...reader(data.visits),
      deleteMany: effect(0),
      count: jest.fn().mockResolvedValue(0),
    },
    profiles: {
      ...reader(data.profiles),
      updateMany: effects.profilesWritten,
    },
    user_roles: {
      ...reader(data.roles),
      deleteMany: effects.rolesDeleted,
      count: jest.fn().mockResolvedValue(0),
    },
    security_audit_events: {
      findFirst: jest.fn(() => Promise.resolve(data.completions[0] ?? null)),
      create: effects.completionWritten,
    },
    user_sessions: { updateMany: effect() },
    auth_users: { updateMany: effect() },
    notification_preferences: { deleteMany: effect() },
    user_accessibility_preferences: { deleteMany: effect() },
    user_locale_preferences: { deleteMany: effect() },
    bed_allocations: { updateMany: effect() },
    transport_assignments: { updateMany: effect() },
    club_memberships: { updateMany: effect() },
    student_house_assignments: { updateMany: effect() },
    student_enrollments: { updateMany: effect(0) },
    student_medical_records: { deleteMany: effect(0) },
    immunization_records: { deleteMany: effect(0) },
    notifications: { deleteMany: effects.notificationsDeleted },
    parental_consents: { updateMany: effect(0) },
    tenant_settings: { findMany: jest.fn().mockResolvedValue([]) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $queryRaw: jest.fn(answerQuery),
    $executeRaw: jest.fn().mockResolvedValue(0),
  };
  // The root client has no register: the hold can only be read in the tx.
  const root = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    $transaction: jest.fn((run: (client: typeof tx) => Promise<unknown>) =>
      run(tx),
    ),
  };
  return { data, tx, root, register, effects, answerQuery };
}

const hold = (over: Row = {}): Row => ({
  id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  subject_ref: SUBJECT,
  expires_at: null,
  released_at: null,
  ...SECRET,
  ...over,
});

async function erase(w: ReturnType<typeof world>) {
  const module = await Test.createTestingModule({
    providers: [
      GdprErasureService,
      { provide: PrismaService, useValue: w.root },
    ],
  }).compile();
  return module.get(GdprErasureService).requestDataErasure(
    SUBJECT,
    'school decision',
    TENANT,
    {
      actorUserId: ADMIN,
      organizationScope: { tenantWide: true, organizationIds: [] },
    },
    CASE_ID,
  );
}

/** When the register lock ran, among all the transaction's statements. */
function registerLockOrder(w: ReturnType<typeof world>) {
  const { calls, invocationCallOrder } = w.tx.$queryRaw.mock;
  const at = calls.findIndex(([query]) =>
    query.sql.includes('LOCK TABLE public.privacy_legal_holds IN SHARE MODE'),
  );
  return invocationCallOrder[at];
}

/** The refusal of one run: status and wire body, never a resolved value. */
async function refusal(w: ReturnType<typeof world>) {
  const outcome = await erase(w).then(
    () => 'ERASURE ADMITTED',
    (error: unknown) =>
      error instanceof HttpException
        ? { status: error.getStatus(), body: error.getResponse() }
        : error,
  );
  return outcome;
}

const heldRefusal = {
  status: 409,
  body: expect.objectContaining({ code: HELD }),
};

function expectNothingErased(w: ReturnType<typeof world>) {
  for (const write of Object.values(w.effects))
    expect(write).not.toHaveBeenCalled();
}

describe('feature 83 FR-013: a legal hold wins over erasure', () => {
  it('AC1 refuses the erasure of a held person with a stable code, erasing nothing', async () => {
    const w = world();
    w.data.holds.push(hold());

    const outcome = await refusal(w);
    expect(outcome).toEqual(heldRefusal);
    expectNothingErased(w);
    const wire = JSON.stringify(outcome);
    for (const secret of [SECRET.ground, SECRET.authority, SUBJECT, 'dddddddd'])
      expect(wire).not.toContain(secret);
  });

  it.each([
    ['learner record', LEARNER, () => undefined],
    [
      'staff record',
      STAFF,
      (w: ReturnType<typeof world>) =>
        w.data.staff.push({
          id: STAFF,
          tenant_id: TENANT,
          user_id: SUBJECT,
          profile_id: null,
          organization_id: SCHOOL,
        }),
    ],
    [
      'guardian record',
      GUARDIAN,
      (w: ReturnType<typeof world>) =>
        w.data.guardians.push({
          id: GUARDIAN,
          tenant_id: TENANT,
          user_id: SUBJECT,
        }),
    ],
  ])('AC1 honours a hold naming the %s', async (_name, ref, arrange) => {
    const w = world();
    arrange(w);
    w.data.holds.push(hold({ subject_ref: ref }));

    await expect(refusal(w)).resolves.toEqual(heldRefusal);
    expectNothingErased(w);
  });

  it('AC1 honours a hold on the user id when the case names the learner record', async () => {
    const w = world();
    w.data.cases[0].subject_ref = LEARNER;
    w.data.holds.push(hold({ subject_ref: SUBJECT }));

    await expect(refusal(w)).resolves.toEqual(heldRefusal);
    expectNothingErased(w);
  });

  it('AC1 honours a hold on the case subject reference, even one the profile no longer owns', async () => {
    const w = world();
    w.data.cases[0].dedupe_key = rightsCaseDedupeKey(
      TENANT,
      SUBJECT,
      'ERASURE',
    );
    w.data.cases[0].subject_ref = SOMEONE;
    w.data.holds.push(hold({ subject_ref: SOMEONE }));

    await expect(refusal(w)).resolves.toEqual(heldRefusal);
  });

  it.each([
    [
      'a learner record',
      (w: ReturnType<typeof world>) =>
        w.data.students.push({
          id: SOMEONE,
          tenant_id: TENANT,
          profile_id: SUBJECT,
          organization_id: SECOND_SCHOOL,
          deleted_at: null,
        }),
    ],
    [
      'a staff record',
      (w: ReturnType<typeof world>) =>
        w.data.staff.push({
          id: STAFF,
          tenant_id: TENANT,
          user_id: SUBJECT,
          profile_id: null,
          organization_id: SECOND_SCHOOL,
        }),
    ],
    [
      'a role',
      (w: ReturnType<typeof world>) =>
        w.data.roles.push({
          id: 'r2',
          user_id: SUBJECT,
          tenant_id: TENANT,
          organization_id: SECOND_SCHOOL,
        }),
    ],
    [
      'a clinic visit',
      (w: ReturnType<typeof world>) =>
        w.data.visits.push({
          tenant_id: TENANT,
          student_id: LEARNER,
          organization_id: SECOND_SCHOOL,
        }),
    ],
    [
      'the approved case itself',
      (w: ReturnType<typeof world>) => {
        w.data.cases[0].organization_id = SECOND_SCHOOL;
      },
    ],
    [
      'their profile',
      (w: ReturnType<typeof world>) => {
        w.data.profiles[0].organization_id = SECOND_SCHOOL;
      },
    ],
    [
      'a canonical grant',
      (w: ReturnType<typeof world>) =>
        w.data.grants.push({ organization_id: SECOND_SCHOOL }),
    ],
  ])(
    'AC1 honours the hold of another school where the person has %s',
    async (_name, arrange) => {
      const w = world();
      arrange(w);
      w.data.holds.push(hold({ organization_id: SECOND_SCHOOL }));

      await expect(refusal(w)).resolves.toEqual(heldRefusal);
      expectNothingErased(w);
    },
  );

  it.each([
    [
      'the person has a tenant-wide role',
      (w: ReturnType<typeof world>) =>
        w.data.roles.push({
          id: 'r0',
          user_id: SUBJECT,
          tenant_id: TENANT,
          organization_id: null,
        }),
    ],
    [
      'the person has a grant of tenant scope',
      (w: ReturnType<typeof world>) =>
        w.data.grants.push({ organization_id: null }),
    ],
    [
      'the person has no school at all',
      (w: ReturnType<typeof world>) => {
        w.data.students.length = 0;
        w.data.cases[0].organization_id = null;
        w.data.profiles[0].organization_id = null;
      },
    ],
  ])('AC1 counts a hold at any school when %s', async (_name, arrange) => {
    const w = world();
    arrange(w);
    w.data.holds.push(hold({ organization_id: SIBLING }));

    await expect(refusal(w)).resolves.toEqual(heldRefusal);
  });

  /** A row of another tenant that would add a school or an id if it were read. */
  const elsewhere = { tenant_id: OTHER_TENANT, organization_id: SIBLING };

  it.each([
    [
      'learner',
      SUBJECT,
      SIBLING,
      (w: ReturnType<typeof world>) =>
        w.data.students.push({
          id: SOMEONE,
          profile_id: SUBJECT,
          deleted_at: null,
          ...elsewhere,
        }),
    ],
    [
      'staff',
      SUBJECT,
      SIBLING,
      (w: ReturnType<typeof world>) =>
        w.data.staff.push({ id: STAFF, user_id: SUBJECT, ...elsewhere }),
    ],
    [
      'guardian',
      GUARDIAN,
      SCHOOL,
      (w: ReturnType<typeof world>) =>
        w.data.guardians.push({ id: GUARDIAN, user_id: SUBJECT, ...elsewhere }),
    ],
    [
      'role',
      SUBJECT,
      SIBLING,
      (w: ReturnType<typeof world>) =>
        w.data.roles.push({ id: 'r9', user_id: SUBJECT, ...elsewhere }),
    ],
    [
      'profile',
      SUBJECT,
      SIBLING,
      (w: ReturnType<typeof world>) =>
        w.data.profiles.unshift({ id: SUBJECT, ...elsewhere }),
    ],
    [
      'clinic-visit',
      SUBJECT,
      SIBLING,
      (w: ReturnType<typeof world>) =>
        w.data.visits.push({ student_id: LEARNER, ...elsewhere }),
    ],
  ])(
    'AC3 reads no %s row of another tenant',
    async (_name, ref, school, arrange) => {
      const w = world();
      arrange(w);
      w.data.holds.push(hold({ subject_ref: ref, organization_id: school }));

      await expect(erase(w)).resolves.toMatchObject({ success: true });
    },
  );

  it('binds the canonical-grant read to the caller tenant and the subject', async () => {
    const w = world();
    await erase(w);

    const reads = w.tx.$queryRaw.mock.calls
      .map(([query]) => query)
      .filter((query) => query.sql.includes('DISTINCT g.organization_id'));
    expect(reads).toHaveLength(1);
    expect(reads[0]).toHaveProperty('values', [SUBJECT, TENANT]);
  });

  it('AC1 keeps a future-dated hold in force', async () => {
    const w = world();
    w.data.holds.push(hold({ expires_at: FUTURE }));

    await expect(refusal(w)).resolves.toEqual(heldRefusal);
  });

  it.each([
    ['released', { released_at: PAST }],
    ['expired', { expires_at: PAST }],
  ])('AC2 no longer refuses once the hold is %s', async (_name, ended) => {
    const w = world();
    const placed = hold();
    w.data.holds.push(placed);
    await expect(refusal(w)).resolves.toEqual(heldRefusal);

    Object.assign(placed, ended);

    await expect(erase(w)).resolves.toMatchObject({ success: true });
    expect(w.effects.completionWritten).toHaveBeenCalledTimes(1);
  });

  it('AC3 ignores, and discloses nothing of, holds of another tenant, school or person', async () => {
    const w = world();
    const inScope = hold();
    w.data.holds.push(inScope);
    await expect(refusal(w)).resolves.toEqual(heldRefusal);

    w.data.holds.length = 0;
    w.data.holds.push(
      hold({ tenant_id: OTHER_TENANT }),
      hold({ organization_id: SIBLING }),
      hold({ subject_ref: SOMEONE }),
    );

    const result = await erase(w);
    expect(result).toMatchObject({ success: true });
    for (const secret of [SECRET.ground, SECRET.authority, 'dddddddd'])
      expect(JSON.stringify(result)).not.toContain(secret);
    for (const [query] of w.register.findFirst.mock.calls) {
      expect(query.where).toMatchObject({ tenant_id: TENANT });
      expect(query.select).toEqual({ id: true });
    }
  });

  it('AC4 refuses, with its own code and no database text in the log, when the register cannot be read', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const w = world();
    w.register.findFirst.mockRejectedValue(new Error(SECRET.ground));

    await expect(refusal(w)).resolves.toEqual({
      status: 503,
      body: expect.objectContaining({ code: UNREADABLE }),
    });
    expectNothingErased(w);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(SECRET.ground);
    warn.mockRestore();
  });

  it.each([
    [HELD, 409, 'error.rights.erasure.legal_hold', 'never', 'unavailable'],
    [
      UNREADABLE,
      503,
      'error.rights.erasure.legal_hold_unreadable',
      'with_backoff',
      'retry_later',
    ],
  ])(
    'the wire envelope of %s is the registered one',
    async (code, status, key, retryability, transition) => {
      jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      const w = world();
      if (code === HELD) w.data.holds.push(hold());
      else w.register.findFirst.mockRejectedValue(new Error(SECRET.ground));

      const wire = await erase(w).then(
        () => 'ERASURE ADMITTED',
        (error: unknown) => filterException(error),
      );

      expect(wire).toMatchObject({
        status,
        body: {
          error: {
            code,
            message_key: key,
            retryability,
            client_transition: transition,
          },
        },
      });
      jest.restoreAllMocks();
    },
  );

  it('locks the register against new holds before reading it', async () => {
    const w = world();
    await erase(w);

    expect(registerLockOrder(w)).toBeLessThan(
      w.register.findFirst.mock.invocationCallOrder[0],
    );
  });

  it('AC4 refuses as unreadable, reading nothing, when the register cannot be locked', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const w = world();
    w.tx.$queryRaw.mockImplementation((query) =>
      query.sql.includes('LOCK TABLE')
        ? Promise.reject(new Error(SECRET.ground))
        : w.answerQuery(query),
    );

    await expect(refusal(w)).resolves.toEqual({
      status: 503,
      body: expect.objectContaining({ code: UNREADABLE }),
    });
    expectNothingErased(w);
    expect(w.register.findFirst).not.toHaveBeenCalled();
    expect(JSON.stringify(warn.mock.calls)).not.toContain(SECRET.ground);
    warn.mockRestore();
  });

  it('replays a fulfilled case under a later hold, but refuses the same hold before fulfilment', async () => {
    const w = world();
    w.data.holds.push(hold());
    await expect(refusal(w)).resolves.toEqual(heldRefusal);

    const counts = Object.fromEntries(
      [
        'studentsAnonymized',
        'enrollmentsSoftDeleted',
        'medicalRecordsErased',
        'clinicVisitsErased',
        'clinicVisitsRestricted',
        'immunizationRecordsErased',
        'bedsReleased',
        'transportReleased',
        'notificationsDeleted',
        'consentsRevoked',
        'rolesRevoked',
        'sessionsRevoked',
        'preferencesCleared',
      ].map((key) => [key, 1]),
    );
    w.data.completions.push({ metadata: { erasure_counts: counts } });
    w.register.findFirst.mockClear();

    await expect(erase(w)).resolves.toMatchObject({ success: true });
    expect(w.register.findFirst).not.toHaveBeenCalled();
    expectNothingErased(w);
  });
});
