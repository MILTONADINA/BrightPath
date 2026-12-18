import { Logger, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { HodDelegationsController } from './hod-delegations.controller';
import { HodController } from './hod.controller';
import { HodGradesService } from './hod-grades.service';
import { resolveHodCapabilities } from './hod-capabilities.helper';

/**
 * Feature 13 (BP-BLUEPRINT-0160-001) FR-002 "`HOD` is an assignment fact, not
 * an authority" and FR-004 (`department_delegations` reach nothing), read with
 * feature 01 Write scope ("a role label or rank (`teacher`, `hod`, ...) grants
 * none") and OWNER-GRANT-001 Option A (authority is per catalogued operation in
 * each grant): POST /hod/grades/verify needs a current BP-GRADE-APPROVE-001
 * grant in the department's school. Headship, a live delegation or a
 * privileged role row only narrow WHICH department's grades.
 *
 * The fake database applies every where-predicate it is given, so a dropped
 * tenant, school, window or revocation predicate changes the outcome.
 */
type Row = Record<string, unknown>;

function matches(row: Row | undefined, where: Row): boolean {
  if (!row) return false;
  return Object.entries(where).every(([key, want]) => {
    if (key === 'AND') return (want as Row[]).every((w) => matches(row, w));
    if (key === 'OR') return (want as Row[]).some((w) => matches(row, w));
    const have = row[key];
    if (want === null) return have === null || have === undefined;
    if (typeof want !== 'object' || want instanceof Date) return have === want;
    const ops = want as Row;
    if ('is' in ops) return matches(have as Row, ops.is as Row);
    const time = (v: unknown) => (v instanceof Date ? v.getTime() : v);
    if ('not' in ops) return have !== ops.not;
    const known = ['in', 'lte', 'gte', 'gt'];
    if (!Object.keys(ops).some((k) => known.includes(k)))
      return matches(have as Row, ops);
    if ('in' in ops && !(ops.in as unknown[]).includes(have)) return false;
    if (have === null || have === undefined)
      return !('lte' in ops || 'gte' in ops || 'gt' in ops);
    const h = time(have) as number;
    if ('lte' in ops && !(h <= (time(ops.lte) as number))) return false;
    if ('gte' in ops && !(h >= (time(ops.gte) as number))) return false;
    if ('gt' in ops && !(h > (time(ops.gt) as number))) return false;
    return true;
  });
}

function table(rows: Row[]) {
  const pick = (args: { where?: Row; take?: number }) =>
    rows
      .filter((r) => matches(r, args.where ?? {}))
      .slice(0, args.take ?? rows.length);
  return {
    rows,
    findMany: jest.fn((args: { where?: Row; take?: number }) =>
      Promise.resolve(pick(args)),
    ),
    findFirst: jest.fn((args: { where?: Row }) =>
      Promise.resolve(pick({ ...args, take: 1 })[0] ?? null),
    ),
    updateMany: jest.fn((args: { where: Row }) =>
      Promise.resolve({ count: pick({ where: args.where }).length }),
    ),
  };
}

const T = 'tenant-A';
const T2 = 'tenant-B';
const ORG_A = 'org-A';
const ORG_B = 'org-B';
const DAY = 86_400_000;
const past = new Date(Date.now() - 10 * DAY);
const yesterday = new Date(Date.now() - DAY);
const created = new Date('2026-01-01T00:00:00Z');

const HOD_A = [{ role: 'hod', organization_id: ORG_A }];
const HOD_AB = [
  { role: 'hod', organization_id: ORG_A },
  { role: 'hod', organization_id: ORG_B },
];
const TEACHER_A = [{ role: 'teacher', organization_id: ORG_A }];

function grant(principal: string, org: string, extra: Row = {}): Row {
  return {
    id: `grant-${principal}-${org}`,
    tenant_id: T,
    scope_kind: 'SCHOOL',
    principal_id: principal,
    role: 'school_administrator',
    status: 'ACTIVE',
    effective_from: past,
    effective_to: null,
    organization_id: org,
    ...extra,
  };
}

function delegation(extra: Row = {}): Row {
  return {
    id: 'del-1',
    tenant_id: T,
    delegate_id: 'teacher-user',
    department_id: 'dept-A',
    permission_key: 'verify_grades',
    is_active: true,
    start_date: past,
    end_date: null,
    created_at: created,
    ...extra,
  };
}

function world(input: {
  grants?: Row[];
  revoked?: string[];
  delegations?: Row[];
}) {
  const db = {
    organizations: table([
      {
        id: ORG_A,
        tenant_id: T,
        type: 'school',
        is_active: true,
        archived_at: null,
      },
      {
        id: ORG_B,
        tenant_id: T,
        type: 'school',
        is_active: true,
        archived_at: null,
      },
      {
        id: 'org-X',
        tenant_id: T2,
        type: 'school',
        is_active: true,
        archived_at: null,
      },
    ]),
    staff: table([
      { id: 'staff-hod', user_id: 'hod-user', tenant_id: T, deleted_at: null },
      {
        id: 'staff-teacher',
        user_id: 'teacher-user',
        tenant_id: T,
        deleted_at: null,
      },
    ]),
    departments: table(
      [
        ['dept-A', T, ORG_A],
        ['dept-B', T, ORG_B],
        ['dept-N', T, null],
        ['dept-T', T2, 'org-X'],
      ].map(([id, tenant, org]) => ({
        id,
        name: id,
        tenant_id: tenant,
        organization_id: org,
        head_of_department_id: 'staff-hod',
        created_at: created,
      })),
    ),
    grades: table(
      [
        ['g-A', T, 'dept-A', ORG_A],
        ['g-B', T, 'dept-B', ORG_B],
        ['g-N', T, 'dept-N', null],
        ['g-T', T2, 'dept-T', 'org-X'],
      ].map(([id, tenant, dept, org]) => ({
        id,
        tenant_id: tenant,
        deleted_at: null,
        verified_at: null,
        entered_by: 'teacher-of-record',
        subjects: {
          tenant_id: tenant,
          department_id: dept,
          departments: { tenant_id: tenant, organization_id: org },
        },
      })),
    ),
    access_grants: table(input.grants ?? []),
    access_grant_revocations: table(
      (input.revoked ?? []).map((id) => ({ tenant_id: T, grant_id: id })),
    ),
    department_delegations: table(input.delegations ?? []),
  };
  const service = new HodGradesService(
    db as never,
    { log: jest.fn() } as never,
  );
  return { db, service };
}

async function refusedNotPermitted(work: Promise<unknown>) {
  const error: unknown = await work.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(DomainException);
  const domain = error as DomainException;
  expect(domain.code).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
  expect(domain.getStatus()).toBe(403);
  // INV-AUTHZ-048: the refusal names no role and no protected identifier.
  expect(JSON.stringify(domain.getResponse())).not.toMatch(
    /hod|teacher|admin|principal|dept-|org-|grant-/i,
  );
}

describe('Feature 13 FR-002/FR-004 grade verification needs the BP-GRADE-APPROVE-001 grant; headship and delegation only narrow', () => {
  it('BP-BLUEPRINT-0160-001 FR-002: headship without the capability is refused and nothing is written', async () => {
    const { db, service } = world({});
    await refusedNotPermitted(
      service.verifyGrades(['g-A'], 'hod-user', T, ['hod'], HOD_A),
    );
    expect(db.grades.updateMany).not.toHaveBeenCalled();
    expect(db.access_grants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          principal_id: 'hod-user',
        }),
      }),
    );
  });

  it('BP-BLUEPRINT-0160-001 FR-004: a live department_delegations row without the capability is refused', async () => {
    const { db, service } = world({ delegations: [delegation()] });
    await refusedNotPermitted(
      service.verifyGrades(['g-A'], 'teacher-user', T, ['teacher'], TEACHER_A),
    );
    expect(db.grades.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0160-001 FR-002: the capability without headship or delegation is refused for that department', async () => {
    const { db, service } = world({ grants: [grant('teacher-user', ORG_A)] });
    await expect(
      service.verifyGrades(['g-A'], 'teacher-user', T, ['teacher'], TEACHER_A),
    ).rejects.toThrow('Missing delegated verify_grades permission');
    expect(db.grades.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0160-001 FR-002: the capability plus headship verifies only that department grades', async () => {
    const { db, service } = world({ grants: [grant('hod-user', ORG_A)] });
    await expect(
      service.verifyGrades(['g-A'], 'hod-user', T, ['hod'], HOD_A),
    ).resolves.toEqual({ count: 1 });
    expect(db.grades.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          subjects: { is: { department_id: { in: ['dept-A'] } } },
        }),
      }),
    );
  });

  it('BP-BLUEPRINT-0160-001 FR-004: the capability plus a live delegation verifies the delegated department', async () => {
    const { service } = world({
      grants: [grant('teacher-user', ORG_A)],
      delegations: [delegation()],
    });
    await expect(
      service.verifyGrades(['g-A'], 'teacher-user', T, ['teacher'], TEACHER_A),
    ).resolves.toEqual({ count: 1 });
  });

  it('BP-BLUEPRINT-0160-001 FR-002: a grant in one school never reaches a department of a sibling school (the same 404 as a missing grade)', async () => {
    const { db, service } = world({ grants: [grant('hod-user', ORG_A)] });
    await expect(
      service.verifyGrades(['g-A', 'g-B'], 'hod-user', T, ['hod'], HOD_AB),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.verifyGrades(['g-B'], 'hod-user', T, ['hod'], HOD_AB),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.grades.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0160-001 FR-002: a department with no school is never covered by a grant (the same 404 as a missing grade)', async () => {
    const { db, service } = world({ grants: [grant('hod-user', ORG_A)] });
    await expect(
      service.verifyGrades(['g-N'], 'hod-user', T, ['hod'], HOD_A),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.grades.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0160-001 FR-002: "not yours" and "not there" are indistinguishable (no existence oracle)', async () => {
    const answer = async (ids: string[]) => {
      const { service } = world({ grants: [grant('hod-user', ORG_A)] });
      const error: unknown = await service
        .verifyGrades(ids, 'hod-user', T, ['hod'], HOD_AB)
        .then(
          () => null,
          (e: unknown) => e,
        );
      expect(error).toBeInstanceOf(NotFoundException);
      const http = error as NotFoundException;
      return JSON.stringify([http.getStatus(), http.getResponse()]);
    };
    const missing = await answer(['g-missing']);
    expect(await answer(['g-B'])).toBe(missing);
    expect(await answer(['g-N'])).toBe(missing);
    expect(await answer(['g-T'])).toBe(missing);
    // A caller with no grant anywhere gets one 403 for every id.
    for (const ids of [['g-A'], ['g-B'], ['g-missing']]) {
      await refusedNotPermitted(
        world({}).service.verifyGrades(ids, 'hod-user', T, ['hod'], HOD_AB),
      );
    }
  });

  it('LB-07-ACADEMIC FR-014: the person who entered a grade may not verify it, whatever they hold', async () => {
    const { db, service } = world({
      grants: [grant('teacher-of-record', ORG_A)],
    });
    db.staff.findFirst.mockResolvedValue({ id: 'staff-hod' });
    await refusedNotPermitted(
      service.verifyGrades(['g-A'], 'teacher-of-record', T, ['hod'], HOD_A),
    );
    expect(db.grades.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0160-001 FR-002: another tenant department is not found and another tenant grant grants nothing', async () => {
    const foreign = world({ grants: [grant('hod-user', ORG_A)] });
    await expect(
      foreign.service.verifyGrades(['g-T'], 'hod-user', T, ['hod'], HOD_A),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(foreign.db.grades.updateMany).not.toHaveBeenCalled();

    const foreignGrant = world({
      grants: [grant('hod-user', 'org-X', { tenant_id: T2 })],
    });
    await refusedNotPermitted(
      foreignGrant.service.verifyGrades(['g-A'], 'hod-user', T, ['hod'], HOD_A),
    );
    expect(foreignGrant.db.grades.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0160-001 FR-004: an expired or revoked delegation is ignored even for a capability holder', async () => {
    for (const row of [
      delegation({ end_date: yesterday }),
      delegation({ is_active: false }),
    ]) {
      const { db, service } = world({
        grants: [grant('teacher-user', ORG_A)],
        delegations: [row],
      });
      await expect(
        service.verifyGrades(
          ['g-A'],
          'teacher-user',
          T,
          ['teacher'],
          TEACHER_A,
        ),
      ).rejects.toThrow('Missing delegated verify_grades permission');
      expect(db.grades.updateMany).not.toHaveBeenCalled();
    }
  });

  it('BP-BLUEPRINT-0160-001 FR-002: an expired or revoked capability grant is refused', async () => {
    for (const input of [
      { grants: [grant('hod-user', ORG_A, { effective_to: yesterday })] },
      { grants: [grant('hod-user', ORG_A)], revoked: ['grant-hod-user-org-A'] },
    ]) {
      const { db, service } = world(input);
      await refusedNotPermitted(
        service.verifyGrades(['g-A'], 'hod-user', T, ['hod'], HOD_A),
      );
      expect(db.grades.updateMany).not.toHaveBeenCalled();
    }
  });

  it('BP-BLUEPRINT-0160-001 FR-002: a current grant of a role that does not hold BP-GRADE-APPROVE-001 is refused', async () => {
    for (const role of ['teacher', 'finance_approver', 'platform_operator']) {
      const { db, service } = world({
        grants: [grant('hod-user', ORG_A, { role })],
      });
      await refusedNotPermitted(
        service.verifyGrades(['g-A'], 'hod-user', T, ['hod'], HOD_A),
      );
      expect(db.grades.updateMany).not.toHaveBeenCalled();
    }
  });

  it('BP-BLUEPRINT-0160-001 FR-002: every capability refusal is logged by reason with no protected identifier', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    try {
      await refusedNotPermitted(
        world({}).service.verifyGrades(['g-A'], 'hod-user', T, ['hod'], HOD_A),
      );
      await expect(
        world({ grants: [grant('hod-user', ORG_A)] }).service.verifyGrades(
          ['g-B'],
          'hod-user',
          T,
          ['hod'],
          HOD_AB,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(() =>
        new HodDelegationsController({} as never).verifyGrades(
          { gradeIds: ['g-A'] } as never,
          {
            user: { sub: 'hod-user', tenant_id: T, actorSub: 'operator-user' },
          } as never,
        ),
      ).toThrow(DomainException);
      const lines = warn.mock.calls.map((call) => String(call[0]));
      expect(lines).toEqual(
        expect.arrayContaining([
          'hod_grade_verify_denied_total{reason=no_grant}',
          'hod_grade_verify_denied_total{reason=uncovered_department}',
          'hod_grade_verify_denied_total{reason=impersonated}',
        ]),
      );
      expect(lines.join('\n')).not.toMatch(
        /tenant-|hod-user|operator-user|dept-|org-|grant-|g-[ABNT]/,
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('BP-BLUEPRINT-0160-001 FR-002: an impersonated request never borrows the impersonated user grant', () => {
    const hod = { verifyGrades: jest.fn() };
    const controller = new HodDelegationsController(hod as never);
    let error: unknown;
    try {
      controller.verifyGrades(
        { gradeIds: ['g-A'] } as never,
        {
          user: { sub: 'hod-user', tenant_id: T, actorSub: 'operator-user' },
          authorizedRoleRows: HOD_A,
        } as never,
      );
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.OPERATION_NOT_PERMITTED,
    );
    expect(hod.verifyGrades).not.toHaveBeenCalled();
  });
});

describe('Feature 13 FR-002/FR-004 the HOD capability read and pending queue follow the grant, not headship', () => {
  it('BP-BLUEPRINT-0160-001 FR-002: headship of every department without the grant advertises no verifyGrades', async () => {
    const { db } = world({});
    await expect(
      resolveHodCapabilities(db as never, 'hod-user', T, HOD_AB),
    ).resolves.toEqual({ verifyGrades: false, departmentIds: [] });
  });

  it('BP-BLUEPRINT-0160-001 FR-004: a live delegation without the grant advertises no verifyGrades', async () => {
    const { db } = world({ delegations: [delegation()] });
    await expect(
      resolveHodCapabilities(db as never, 'teacher-user', T, TEACHER_A),
    ).resolves.toEqual({ verifyGrades: false, departmentIds: [] });
  });

  it('BP-BLUEPRINT-0160-001 FR-002: only departments in a school carrying the grant are advertised', async () => {
    const { db } = world({ grants: [grant('hod-user', ORG_A)] });
    await expect(
      resolveHodCapabilities(db as never, 'hod-user', T, HOD_AB),
    ).resolves.toEqual({ verifyGrades: true, departmentIds: ['dept-A'] });
    for (const input of [
      { grants: [grant('hod-user', ORG_A, { effective_to: yesterday })] },
      { grants: [grant('hod-user', ORG_A)], revoked: ['grant-hod-user-org-A'] },
      { grants: [grant('hod-user', ORG_A, { role: 'teacher' })] },
      { grants: [grant('hod-user', 'org-X', { tenant_id: T2 })] },
    ]) {
      await expect(
        resolveHodCapabilities(world(input).db as never, 'hod-user', T, HOD_AB),
      ).resolves.toEqual({ verifyGrades: false, departmentIds: [] });
    }
  });

  it('BP-BLUEPRINT-0160-001 FR-002: the capability read is refused while impersonating', async () => {
    const hod = { getCapabilities: jest.fn() };
    await refusedNotPermitted(
      new HodController(hod as never).capabilities({
        user: { sub: 'hod-user', tenant_id: T, actorSub: 'operator-user' },
        authorizedRoleRows: HOD_A,
      } as never),
    );
    expect(hod.getCapabilities).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0160-001 FR-002: headship alone never lists a pending queue', async () => {
    const { db, service } = world({});
    await refusedNotPermitted(
      service.findPendingGrades('dept-A', T, {
        userId: 'hod-user',
        roles: ['hod'],
        roleRows: HOD_A,
      }),
    );
    expect(db.grades.findMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0160-001 FR-002: a sibling-school or school-less department queue is the same 404 as a missing one', async () => {
    for (const dept of ['dept-B', 'dept-N', 'dept-T', 'dept-missing']) {
      const { db, service } = world({ grants: [grant('hod-user', ORG_A)] });
      await expect(
        service.findPendingGrades(dept, T, {
          userId: 'hod-user',
          roles: ['hod'],
          roleRows: HOD_AB,
        }),
      ).rejects.toThrow(new NotFoundException('Department not found'));
      expect(db.grades.findMany).not.toHaveBeenCalled();
    }
  });

  it('LB-07-ACADEMIC FR-014 NOT_PROVEN (verification-queue self-exclusion only; append-only correction/withdrawal and learner/guardian refusal are not exercised here): the queue omits grades the caller entered and lists the rest', async () => {
    const { db, service } = world({ grants: [grant('hod-user', ORG_A)] });
    db.grades.rows.push({
      id: 'g-A-own',
      tenant_id: T,
      deleted_at: null,
      verified_at: null,
      entered_by: 'hod-user',
      subjects: {
        tenant_id: T,
        department_id: 'dept-A',
        departments: { tenant_id: T, organization_id: ORG_A },
      },
    });
    const rows = (await service.findPendingGrades('dept-A', T, {
      userId: 'hod-user',
      roles: ['hod'],
      roleRows: HOD_A,
    })) as Array<{ id: string }>;
    expect(rows.map(({ id }) => id)).toEqual(['g-A']);
  });

  it('BP-BLUEPRINT-0160-001 FR-002: the pending queue is refused while impersonating', () => {
    const hod = { findPendingGrades: jest.fn() };
    expect(() =>
      new HodDelegationsController(hod as never).findPendingGrades('dept-A', {
        user: { sub: 'hod-user', tenant_id: T, actorSub: 'operator-user' },
        authorizedRoleRows: HOD_A,
      } as never),
    ).toThrow(DomainException);
    expect(hod.findPendingGrades).not.toHaveBeenCalled();
  });
});

/**
 * GET /hod/capabilities must agree with POST /hod/grades/verify: the read lists
 * a department exactly when the write would verify that department's grade.
 * Before this, the read intersected headship/delegation with the grant, so a
 * BP-GRADE-APPROVE-001 holder narrowed by a privileged role row in the school
 * (no headship) was told `verifyGrades: false` while the write admitted them.
 */
describe('Feature 13 FR-002: GET /hod/capabilities equals what POST /hod/grades/verify admits', () => {
  const ADMIN_A = [{ role: 'admin', organization_id: ORG_A }];
  const ADMIN_B = [{ role: 'admin', organization_id: ORG_B }];
  const ADMIN_TENANT = [{ role: 'admin', organization_id: null }];
  const GRADE_OF: Record<string, string> = {
    'dept-A': 'g-A',
    'dept-B': 'g-B',
    'dept-N': 'g-N',
  };
  const CASES: Array<{
    name: string;
    user: string;
    roles: string[];
    roleRows: Array<{ role: string; organization_id: string | null }>;
    input: Parameters<typeof world>[0];
    expected: string[];
  }> = [
    {
      name: 'grant + privileged role row in the school, no headship',
      user: 'admin-user',
      roles: ['admin'],
      roleRows: ADMIN_A,
      input: { grants: [grant('admin-user', ORG_A)] },
      expected: ['dept-A'],
    },
    {
      name: 'grant in both schools + tenant-wide privileged row',
      user: 'admin-user',
      roles: ['admin'],
      roleRows: ADMIN_TENANT,
      input: {
        grants: [grant('admin-user', ORG_A), grant('admin-user', ORG_B)],
      },
      expected: ['dept-A', 'dept-B'],
    },
    {
      name: 'grant in school A, privileged row only in sibling school B',
      user: 'admin-user',
      roles: ['admin'],
      roleRows: ADMIN_B,
      input: { grants: [grant('admin-user', ORG_A)] },
      expected: [],
    },
    {
      name: 'grant + headship of every department',
      user: 'hod-user',
      roles: ['hod'],
      roleRows: HOD_AB,
      input: { grants: [grant('hod-user', ORG_A)] },
      expected: ['dept-A'],
    },
    {
      name: 'grant + live delegation',
      user: 'teacher-user',
      roles: ['teacher'],
      roleRows: TEACHER_A,
      input: {
        grants: [grant('teacher-user', ORG_A)],
        delegations: [delegation()],
      },
      expected: ['dept-A'],
    },
    {
      name: 'grant, no headship, no delegation, no privileged row',
      user: 'teacher-user',
      roles: ['teacher'],
      roleRows: TEACHER_A,
      input: { grants: [grant('teacher-user', ORG_A)] },
      expected: [],
    },
    {
      name: 'privileged role label with no grant',
      user: 'admin-user',
      roles: ['admin'],
      roleRows: ADMIN_TENANT,
      input: {},
      expected: [],
    },
    {
      name: 'expired grant',
      user: 'admin-user',
      roles: ['admin'],
      roleRows: ADMIN_A,
      input: {
        grants: [grant('admin-user', ORG_A, { effective_to: yesterday })],
      },
      expected: [],
    },
    {
      name: 'revoked grant',
      user: 'admin-user',
      roles: ['admin'],
      roleRows: ADMIN_A,
      input: {
        grants: [grant('admin-user', ORG_A)],
        revoked: ['grant-admin-user-org-A'],
      },
      expected: [],
    },
  ];

  it.each(CASES)(
    'BP-BLUEPRINT-0160-001 FR-002: $name',
    async ({ user, roles, roleRows, input, expected }) => {
      const read = await resolveHodCapabilities(
        world(input).db as never,
        user,
        T,
        roleRows,
      );
      expect(read).toEqual({
        verifyGrades: expected.length > 0,
        departmentIds: expected,
      });
      // Every department: the write admits it iff the read listed it.
      for (const [department, gradeId] of Object.entries(GRADE_OF)) {
        const { service } = world(input);
        const admitted = await service
          .verifyGrades([gradeId], user, T, roles, roleRows)
          .then(
            () => true,
            () => false,
          );
        expect([department, admitted]).toEqual([
          department,
          read.departmentIds.includes(department),
        ]);
      }
    },
  );
});
