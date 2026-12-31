import 'reflect-metadata';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SCHOOL_CAPABILITY_KEY } from '../auth/role-grants/school-capability.guard';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import { readCommittedSession } from './attendance-commit-read.helper';
import { COMMIT_SELECT } from './attendance-configured-commit.helper';
import { AttendanceCommitReadController } from './attendance-commit-read.controller';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ConfiguredRosterQueryDto } from './dto/attendance-configured-session.dto';
import {
  CommittedActorDto,
  CommittedSessionViewDto,
} from './dto/attendance-commit-read.dto';
import {
  RESPONSE_DTO_KEY,
  declaredResponseKeys,
  projectResponse,
  undeclaredResponseKeys,
} from '../common/validation/response-projection';

/**
 * Feature-31 FR-010 / feature-01 attendance correction: the committed register read that
 * gives the portal the commit_id and each learner's current version_no. Every query must
 * carry tenant_id AND the session's school (Prisma runs as service_role, bypassing RLS).
 */

const TENANT_A = '00000000-0000-4000-8000-00000000000a';
const TENANT_B = '00000000-0000-4000-8000-00000000000b';
const SCHOOL_A = '10000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '10000000-0000-4000-8000-00000000000b';
const ACTOR = '20000000-0000-4000-8000-000000000001';
const SESSION = '30000000-0000-4000-8000-000000000001';
const SIBLING_SESSION = '30000000-0000-4000-8000-000000000002';
const COHORT = '40000000-0000-4000-8000-000000000001';
const SIBLING_COHORT = '40000000-0000-4000-8000-000000000002';
const COMMIT = '50000000-0000-4000-8000-000000000001';
const FORGED_COMMIT = '50000000-0000-4000-8000-0000000000ff';
const L1 = '60000000-0000-4000-8000-000000000001';
const L2 = '60000000-0000-4000-8000-000000000002';
const L3 = '60000000-0000-4000-8000-000000000003';
const COMMITTER = '70000000-0000-4000-8000-000000000001';

type Row = Record<string, unknown>;

/** Minimal where-matcher: equality, { in }, { gt }, { lte }, OR. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Row[]).some((or) => matches(row, or));
    const value = row[key];
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as {
        in?: unknown[];
        gt?: string | Date;
        lte?: Date;
        not?: null;
      };
      // `not: null` is IS NOT NULL.
      if (c.not === null) return value !== null && value !== undefined;
      if (c.in) return c.in.includes(value);
      if (c.gt instanceof Date) return value instanceof Date && value > c.gt;
      if (c.gt !== undefined) return String(value) > c.gt;
      if (c.lte) return value instanceof Date && value <= c.lte;
    }
    return value === cond;
  });
}

function table(rows: Row[]) {
  return {
    findFirst: jest.fn(
      async ({ where }: { where: Row }) =>
        rows.find((r) => matches(r, where)) ?? null,
    ),
    findMany: jest.fn(
      async ({ where, take }: { where: Row; take?: number }) => {
        const found = rows
          .filter((r) => matches(r, where))
          .sort((a, b) =>
            String(a.learner_id).localeCompare(String(b.learner_id)),
          );
        return take ? found.slice(0, take) : found;
      },
    ),
  };
}

const committedAt = new Date('2026-11-10T08:00:00.000Z');

/** A current grant of the committer in tenant A; override to make it not count. */
function grant(over: Row = {}): Row {
  return {
    id: 'g1',
    principal_id: COMMITTER,
    tenant_id: TENANT_A,
    status: 'ACTIVE',
    // A role grant: membership. A named grant has no role (AS-CG5).
    role: 'teacher',
    effective_from: new Date('2020-01-01T00:00:00.000Z'),
    effective_to: null,
    created_at: new Date('2020-01-01T00:00:00.000Z'),
    ...over,
  };
}

function fixture() {
  return {
    user_roles: table([{ id: 'r1', user_id: COMMITTER, tenant_id: TENANT_A }]),
    access_grants: table([]),
    access_grant_revocations: table([]),
    staff: table([]),
    hr_employments: table([]),
    hr_exit_transitions: table([]),
    classes: table([
      {
        id: COHORT,
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        class_teacher_id: null,
      },
      {
        id: SIBLING_COHORT,
        tenant_id: TENANT_A,
        organization_id: SCHOOL_B,
        class_teacher_id: null,
      },
    ]),
    attendance_sessions: table([
      {
        id: SESSION,
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        cohort_id: COHORT,
        session_date: new Date('2026-11-10T00:00:00.000Z'),
        configured_session_id: 'MORNING',
        policy_version_id: 'p1',
        roster_version: 1,
        status: 'committed',
        opened_at: committedAt,
        open_intent_id: null,
      },
      {
        id: SIBLING_SESSION,
        tenant_id: TENANT_A,
        organization_id: SCHOOL_B,
        cohort_id: SIBLING_COHORT,
        session_date: new Date('2026-11-10T00:00:00.000Z'),
        configured_session_id: 'MORNING',
        policy_version_id: 'p1',
        roster_version: 1,
        status: 'committed',
        opened_at: committedAt,
        open_intent_id: null,
      },
    ]),
    attendance_commits: table([
      // A forged row naming the same session under another tenant: only the tenant +
      // school predicates on the commit query keep it out.
      {
        id: FORGED_COMMIT,
        tenant_id: TENANT_B,
        organization_id: SCHOOL_A,
        session_id: SESSION,
        intent_id: 'i-forged',
        effect_id: 'e-forged',
        base_roster_version: 9,
        policy_version_id: 'p-forged',
        entry_count: 99,
        committed_at: committedAt,
      },
      {
        id: COMMIT,
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        session_id: SESSION,
        intent_id: 'i-1',
        effect_id: 'e-1',
        base_roster_version: 1,
        policy_version_id: 'p1',
        entry_count: 3,
        committed_at: committedAt,
        committed_by: COMMITTER,
      },
    ]),
    // The other tenant's and the tenant-less rows come first, so a lookup that
    // loses its tenant predicate returns one of them.
    profiles: table([
      { id: COMMITTER, tenant_id: TENANT_B, full_name: 'Other Tenant Name' },
      { id: COMMITTER, tenant_id: null, full_name: 'No Tenant Name' },
      {
        id: COMMITTER,
        tenant_id: TENANT_A,
        full_name: 'Amina Otieno',
        email: 'amina@example.test',
        phone: '+254700000000',
      },
    ]),
    attendance_commit_marks: table([
      {
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        commit_id: COMMIT,
        learner_id: L1,
        status: 'PRESENT',
      },
      {
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        commit_id: COMMIT,
        learner_id: L2,
        status: 'ABSENT',
      },
      {
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        commit_id: COMMIT,
        learner_id: L3,
        status: 'PRESENT',
      },
    ]),
    attendance_corrections: table([
      {
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        commit_id: COMMIT,
        learner_id: L2,
        version_no: 2,
        status: 'EXCUSED',
      },
      {
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        commit_id: COMMIT,
        learner_id: L2,
        version_no: 3,
        status: 'PRESENT',
      },
    ]),
  };
}

const adminGrant = (school: string): SchoolCapabilityGrant => ({
  organizationId: school,
  role: 'school_administrator',
  capability: 'BP-ATTENDANCE-PROJECTION-001',
});

describe('BP-ATTENDANCE-CORRECT-001 committed register read (commit_id + version_no)', () => {
  it('returns the commit_id and each learner current version_no and status', async () => {
    const prisma = fixture();
    const view = await readCommittedSession(
      prisma as never,
      ACTOR,
      TENANT_A,
      { grants: [adminGrant(SCHOOL_A)] },
      SESSION,
      {},
    );
    expect(view.commit_id).toBe(COMMIT);
    expect(view.status).toBe('committed');
    expect(view.marks.data).toEqual([
      {
        learner_id: L1,
        committed_status: 'PRESENT',
        current_status: 'PRESENT',
        version_no: 1,
      },
      {
        learner_id: L2,
        committed_status: 'ABSENT',
        current_status: 'PRESENT',
        version_no: 3,
      },
      {
        learner_id: L3,
        committed_status: 'PRESENT',
        current_status: 'PRESENT',
        version_no: 1,
      },
    ]);
    expect(prisma.attendance_commits.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT_A,
          organization_id: SCHOOL_A,
          session_id: SESSION,
        },
      }),
    );
    expect(prisma.attendance_commit_marks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT_A,
          organization_id: SCHOOL_A,
          commit_id: COMMIT,
        },
      }),
    );
  });

  it('projects the route response onto CommittedSessionViewDto without dropping a field (FR-006)', async () => {
    expect(
      Reflect.getMetadata(
        RESPONSE_DTO_KEY,
        AttendanceCommitReadController.prototype.committed,
      ),
    ).toBe(CommittedSessionViewDto);
    const view = await readCommittedSession(
      fixture() as never,
      ACTOR,
      TENANT_A,
      { grants: [adminGrant(SCHOOL_A)] },
      SESSION,
      {},
    );
    expect(undeclaredResponseKeys(CommittedSessionViewDto, view)).toEqual([]);
    expect(projectResponse(CommittedSessionViewDto, view)).toEqual(view);
    expect(view.pagination).toBe('LIVE_KEYSET');
    expect(view.marks.pagination).toBe(view.pagination);
  });

  it('never returns a commit row of another tenant that names the same session', async () => {
    const prisma = fixture();
    const view = await readCommittedSession(
      prisma as never,
      ACTOR,
      TENANT_A,
      { grants: [adminGrant(SCHOOL_A)] },
      SESSION,
      {},
    );
    expect(view.commit_id).not.toBe(FORGED_COMMIT);
    expect(view.entry_count).toBe(3);
  });

  it('refuses a cross-tenant caller with the not-found code and reads no commit', async () => {
    const prisma = fixture();
    await expect(
      readCommittedSession(
        prisma as never,
        ACTOR,
        TENANT_B,
        { grants: [adminGrant(SCHOOL_A)] },
        SESSION,
        {},
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_SESSION_NOT_FOUND });
    expect(prisma.attendance_commits.findFirst).not.toHaveBeenCalled();
  });

  it('refuses a sibling-school session when the grant covers only school A', async () => {
    const prisma = fixture();
    await expect(
      readCommittedSession(
        prisma as never,
        ACTOR,
        TENANT_A,
        { grants: [adminGrant(SCHOOL_A)] },
        SIBLING_SESSION,
        {},
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_SESSION_NOT_FOUND });
    expect(prisma.attendance_commits.findFirst).not.toHaveBeenCalled();
  });

  it('answers ATTENDANCE_COMMIT_NOT_FOUND for a session that is not committed', async () => {
    const prisma = fixture();
    prisma.attendance_commits = table([]);
    const error = await readCommittedSession(
      prisma as never,
      ACTOR,
      TENANT_A,
      { grants: [adminGrant(SCHOOL_A)] },
      SESSION,
      {},
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect(error).toMatchObject({
      code: ErrorCode.ATTENDANCE_COMMIT_NOT_FOUND,
    });
  });

  it('pages marks with a learner cursor (limit + 1 probe, bounded page)', async () => {
    const prisma = fixture();
    const first = await readCommittedSession(
      prisma as never,
      ACTOR,
      TENANT_A,
      { grants: [adminGrant(SCHOOL_A)] },
      SESSION,
      { limit: 2 },
    );
    expect(first.marks.data.map((m) => m.learner_id)).toEqual([L1, L2]);
    expect(first.marks.meta).toEqual({
      limit: 2,
      hasMore: true,
      nextCursor: L2,
    });
    expect(prisma.attendance_commit_marks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 3 }),
    );
    const second = await readCommittedSession(
      prisma as never,
      ACTOR,
      TENANT_A,
      { grants: [adminGrant(SCHOOL_A)] },
      SESSION,
      { limit: 2, after: L2 },
    );
    expect(second.marks.data.map((m) => m.learner_id)).toEqual([L3]);
    expect(second.marks.meta.hasMore).toBe(false);
  });

  it('rejects a page size above 100 at the DTO boundary', async () => {
    const errors = await validate(
      plainToInstance(ConfiguredRosterQueryDto, { limit: '101' }),
    );
    expect(errors.map((e) => e.property)).toContain('limit');
  });

  it('declares the corrector and projection capabilities on the route', () => {
    const declared = Reflect.getMetadata(
      SCHOOL_CAPABILITY_KEY,
      AttendanceCommitReadController.prototype.committed,
    );
    expect(declared).toEqual([
      'BP-ATTENDANCE-CORRECT-001',
      'BP-ATTENDANCE-PROJECTION-001',
    ]);
  });

  it('delegates to the service with the server-derived tenant and grants', async () => {
    const service = { committed: jest.fn().mockResolvedValue({}) };
    const controller = new AttendanceCommitReadController(service as never);
    const grants = [adminGrant(SCHOOL_A)];
    await controller.committed(
      {
        user: { sub: ACTOR, tenant_id: TENANT_A },
        tenantId: TENANT_A,
        schoolCapabilityGrants: grants,
      } as never,
      SESSION,
      { limit: 10 },
    );
    expect(service.committed).toHaveBeenCalledWith(
      ACTOR,
      TENANT_A,
      { grants },
      SESSION,
      { limit: 10 },
    );
  });
});

describe('committed register read: who committed (J045)', () => {
  const read = (
    prisma: ReturnType<typeof fixture>,
    tenantId = TENANT_A,
    sessionId = SESSION,
  ) =>
    readCommittedSession(
      prisma as never,
      ACTOR,
      tenantId,
      { grants: [adminGrant(SCHOOL_A)] },
      sessionId,
      {},
    );

  it('returns the stored committer as person_id and display_name through the projection', async () => {
    const prisma = fixture();
    const view = await read(prisma);
    expect(view.committed_by).toEqual({
      person_id: COMMITTER,
      display_name: 'Amina Otieno',
    });
    expect(undeclaredResponseKeys(CommittedSessionViewDto, view)).toEqual([]);
    expect(projectResponse(CommittedSessionViewDto, view)).toEqual(view);
    expect(prisma.attendance_commits.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({ committed_by: true }),
      }),
    );
  });

  it('looks the name up by id and tenant and selects the name only', async () => {
    const prisma = fixture();
    await read(prisma);
    expect(prisma.profiles.findFirst.mock.calls).toEqual([
      [
        {
          where: { id: COMMITTER, tenant_id: TENANT_A },
          select: { full_name: true, status: true },
        },
      ],
    ]);
  });

  it('keeps the reference and shows no name when this tenant holds no profile for the person', async () => {
    const prisma = fixture();
    prisma.profiles = table([
      { id: COMMITTER, tenant_id: TENANT_B, full_name: 'Other Tenant Name' },
      { id: COMMITTER, tenant_id: null, full_name: 'No Tenant Name' },
    ]);
    const view = await read(prisma);
    expect(view.committed_by).toEqual({
      person_id: COMMITTER,
      display_name: null,
    });
  });

  it.each([
    ['left the tenant', null, 'Amina Otieno'],
    ['moved to another tenant', TENANT_B, 'Amina Otieno'],
    ['was erased', null, 'ERASED_0f1e2d3c4b5a'],
  ])(
    'shows no name and reads no other name source when the committer %s',
    async (_, profileTenant, profileName) => {
      const name = { full_name: 'Amina Otieno' };
      const person = {
        id: COMMITTER,
        user_id: COMMITTER,
        tenant_id: TENANT_A,
      };
      // Every other place that can still hold the name after erasure.
      const tables = {
        ...fixture(),
        profiles: table([
          { id: COMMITTER, tenant_id: profileTenant, full_name: profileName },
        ]),
        public_users: table([
          { ...person, ...name, first_name: 'Amina', last_name: 'Otieno' },
        ]),
        auth_users: table([{ ...person, raw_user_meta_data: name }]),
        staff: table([{ ...person, ...name }]),
      };
      const touched = new Set<string>();
      const prisma = new Proxy(tables, {
        get(target, property, receiver): unknown {
          if (typeof property === 'string') touched.add(property);
          return Reflect.get(target, property, receiver);
        },
      });

      const view = await read(prisma);

      expect(view.committed_by).toEqual({
        person_id: COMMITTER,
        display_name: null,
      });
      expect([...touched].sort()).toEqual([
        'attendance_commit_marks',
        'attendance_commits',
        'attendance_corrections',
        'attendance_sessions',
        'classes',
        'profiles',
      ]);
      expect(tables.profiles.findFirst).toHaveBeenCalledTimes(1);
      // No relation joined onto the commit row can carry a name either.
      expect(tables.attendance_commits.findFirst).toHaveBeenCalledWith({
        where: expect.anything(),
        select: { ...COMMIT_SELECT, committed_by: true },
      });
    },
  );

  const committedBy = async (over: Partial<ReturnType<typeof fixture>>) =>
    (await read({ ...fixture(), ...over })).committed_by.display_name;

  it('keeps the name of a grant-only member who has no role row', async () => {
    await expect(
      committedBy({
        user_roles: table([]),
        access_grants: table([grant()]),
      }),
    ).resolves.toBe('Amina Otieno');
  });
  it('names nobody whose only grant is a named grant (feature 30 AS-CG5)', async () => {
    await expect(
      committedBy({
        user_roles: table([]),
        access_grants: table([grant({ role: null })]),
      }),
    ).resolves.toBeNull();
  });

  it.each([
    ['no role row and no grant', []],
    ['a grant in another tenant only', [grant({ tenant_id: TENANT_B })]],
    ['a grant of another person', [grant({ principal_id: ACTOR })]],
    ['a revoked-status grant', [grant({ status: 'REVOKED' })]],
    [
      'an expired grant',
      [grant({ effective_to: new Date('2021-01-01T00:00:00.000Z') })],
    ],
    [
      'a grant not yet in effect',
      [grant({ effective_from: new Date('2999-01-01T00:00:00.000Z') })],
    ],
  ])('shows no name when the committer holds %s', async (_, grants) => {
    await expect(
      committedBy({
        user_roles: table([
          { id: 'r2', user_id: COMMITTER, tenant_id: TENANT_B },
          { id: 'r3', user_id: ACTOR, tenant_id: TENANT_A },
        ]),
        access_grants: table(grants),
      }),
    ).resolves.toBeNull();
  });

  it('shows no name when the only grant has a revocation fact', async () => {
    await expect(
      committedBy({
        user_roles: table([]),
        access_grants: table([grant()]),
        access_grant_revocations: table([
          { grant_id: 'g1', tenant_id: TENANT_A },
        ]),
      }),
    ).resolves.toBeNull();
  });

  it('ignores a revocation fact recorded under another tenant', async () => {
    await expect(
      committedBy({
        user_roles: table([]),
        access_grants: table([grant()]),
        access_grant_revocations: table([
          { grant_id: 'g1', tenant_id: TENANT_B },
        ]),
      }),
    ).resolves.toBe('Amina Otieno');
  });

  it('finds a current grant that sorts after a full page of revoked ones', async () => {
    const ids = Array.from(
      { length: 101 },
      (_, i) => `g${String(i).padStart(3, '0')}`,
    );
    await expect(
      committedBy({
        user_roles: table([]),
        access_grants: table(ids.map((id) => grant({ id }))),
        access_grant_revocations: table(
          ids
            .slice(0, 100)
            .map((id) => ({ grant_id: id, tenant_id: TENANT_A })),
        ),
      }),
    ).resolves.toBe('Amina Otieno');
  });

  const staffRow = (over: Row = {}): Row => ({
    id: 'staff-1',
    tenant_id: TENANT_A,
    user_id: COMMITTER,
    ...over,
  });
  const employmentRow = (over: Row = {}): Row => ({
    id: 'emp-1',
    tenant_id: TENANT_A,
    staff_id: 'staff-1',
    updated_at: new Date('2025-01-01T00:00:00.000Z'),
    ...over,
  });
  const exitRow = (over: Row = {}): Row => ({
    id: 'exit-1',
    tenant_id: TENANT_A,
    employment_id: 'emp-1',
    state: 'effected',
    effective_at: new Date('2025-01-01T00:00:00.000Z'),
    ...over,
  });
  /** A grant-only member (grant made 2020) with a staff exit recorded in 2025. */
  const exited = (
    staff: Row[] = [staffRow()],
    employments: Row[] = [employmentRow()],
    exits: Row[] = [exitRow()],
    grants: Row[] = [grant()],
  ) => ({
    user_roles: table([]),
    access_grants: table(grants),
    staff: table(staff),
    hr_employments: table(employments),
    hr_exit_transitions: table(exits),
  });

  it('shows no name when the only grant was made before a staff exit that took effect', async () => {
    await expect(committedBy(exited())).resolves.toBeNull();
  });

  it('measures the grant against the latest exit, not the first one found', async () => {
    const older = exitRow({
      id: 'exit-0',
      effective_at: new Date('2019-01-01T00:00:00.000Z'),
    });
    await expect(
      committedBy(exited(undefined, undefined, [older, exitRow()])),
    ).resolves.toBeNull();
  });

  it('measures the grant against the instant a late exit was carried out', async () => {
    const carriedOut = employmentRow({
      updated_at: new Date('2025-03-01T00:00:00.000Z'),
    });
    const between = grant({ created_at: new Date('2025-02-01T00:00:00.000Z') });
    await expect(
      committedBy(exited(undefined, [carriedOut], undefined, [between])),
    ).resolves.toBeNull();
  });

  it('still counts the due instant when the employment was last written before it', async () => {
    const endedEarlier = employmentRow({
      updated_at: new Date('2019-01-01T00:00:00.000Z'),
    });
    await expect(
      committedBy(exited(undefined, [endedEarlier])),
    ).resolves.toBeNull();
  });

  it('keeps the name of a grant made after the exit', async () => {
    const rehired = grant({ created_at: new Date('2025-06-01T00:00:00.000Z') });
    await expect(
      committedBy(exited(undefined, undefined, undefined, [rehired])),
    ).resolves.toBe('Amina Otieno');
  });

  it.each([
    [
      'a scheduled exit',
      exited(undefined, undefined, [exitRow({ state: 'scheduled' })]),
    ],
    [
      'a cancelled exit',
      exited(undefined, undefined, [exitRow({ state: 'cancelled' })]),
    ],
    [
      'an exit recorded under another tenant',
      exited(undefined, undefined, [exitRow({ tenant_id: TENANT_B })]),
    ],
    [
      "an exit of another person's employment",
      exited(undefined, undefined, [exitRow({ employment_id: 'emp-9' })]),
    ],
    [
      'an employment recorded under another tenant',
      exited(undefined, [employmentRow({ tenant_id: TENANT_B })]),
    ],
    [
      "another person's employment",
      exited(undefined, [employmentRow({ staff_id: 'staff-9' })]),
    ],
    [
      'a staff record under another tenant',
      exited([staffRow({ tenant_id: TENANT_B })]),
    ],
    ["another person's staff record", exited([staffRow({ user_id: ACTOR })])],
  ])('keeps the name of a grant-only member despite %s', async (_, rows) => {
    await expect(committedBy(rows)).resolves.toBe('Amina Otieno');
  });

  it('reads no staff or exit record when a role row already proves membership', async () => {
    const prisma = fixture();
    await read(prisma);
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    expect(prisma.hr_exit_transitions.findMany).not.toHaveBeenCalled();
  });

  it('shows no name for a disabled account that still has a role row', async () => {
    await expect(
      committedBy({
        profiles: table([
          {
            id: COMMITTER,
            tenant_id: TENANT_A,
            full_name: 'Amina Otieno',
            status: 'archived',
          },
        ]),
      }),
    ).resolves.toBeNull();
  });

  it('shows a blank stored name as no name', async () => {
    const prisma = fixture();
    prisma.profiles = table([
      { id: COMMITTER, tenant_id: TENANT_A, full_name: '  ' },
    ]);
    expect((await read(prisma)).committed_by.display_name).toBeNull();
  });

  it.each([
    ['another tenant', TENANT_B, SESSION],
    ['a sibling school', TENANT_A, SIBLING_SESSION],
  ])('returns nothing and reads no person for %s', async (_, tenant, id) => {
    const prisma = fixture();
    await expect(read(prisma, tenant, id)).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_SESSION_NOT_FOUND,
    });
    expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
  });

  it('declares exactly person_id and display_name for the committer and drops anything else', () => {
    expect(declaredResponseKeys(CommittedActorDto)).toEqual([
      'person_id',
      'display_name',
    ]);
    const leaked = {
      committed_by: {
        person_id: COMMITTER,
        display_name: 'Amina Otieno',
        email: 'amina@example.test',
        phone: '+254700000000',
        national_id: '12345678',
      },
    };
    expect(undeclaredResponseKeys(CommittedSessionViewDto, leaked)).toEqual([
      'committed_by.email',
      'committed_by.phone',
      'committed_by.national_id',
    ]);
    expect(projectResponse(CommittedSessionViewDto, leaked)).toEqual({
      committed_by: { person_id: COMMITTER, display_name: 'Amina Otieno' },
    });
  });
});
