import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import { readCommittedSession } from './attendance-commit-read.helper';
import { AttendanceCommitReadController } from './attendance-commit-read.controller';
import {
  CommittedSessionQueryDto,
  CommittedSessionViewDto,
} from './dto/attendance-commit-read.dto';
import {
  projectResponse,
  undeclaredResponseKeys,
} from '../common/validation/response-projection';

/**
 * PREFLIGHT G5.4 ("preserves append-only correction"): the committed register
 * read lists every version of each learner's mark (version 1 = the commit
 * mark, n = correction n), not only the current one, when the caller asks with
 * `include_history=true`. Default response shape is unchanged. Every query
 * carries tenant_id and the session's school (Prisma bypasses RLS).
 */

const TENANT_A = '00000000-0000-4000-8000-00000000000a';
const TENANT_B = '00000000-0000-4000-8000-00000000000b';
const SCHOOL_A = '10000000-0000-4000-8000-00000000000a';
const ACTOR = '20000000-0000-4000-8000-000000000001';
const SESSION = '30000000-0000-4000-8000-000000000001';
const COHORT = '40000000-0000-4000-8000-000000000001';
const COMMIT = '50000000-0000-4000-8000-000000000001';
const L1 = '60000000-0000-4000-8000-000000000001';
const L2 = '60000000-0000-4000-8000-000000000002';

type Row = Record<string, unknown>;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as { in?: unknown[]; gt?: string };
      if (c.in) return c.in.includes(row[key]);
      if (c.gt !== undefined) return String(row[key]) > c.gt;
    }
    return row[key] === cond;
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
const scope = {
  tenant_id: TENANT_A,
  organization_id: SCHOOL_A,
  commit_id: COMMIT,
};

function fixture() {
  return {
    classes: table([
      {
        id: COHORT,
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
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
    ]),
    attendance_commits: table([
      {
        id: COMMIT,
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        session_id: SESSION,
        intent_id: 'i-1',
        effect_id: 'e-1',
        base_roster_version: 1,
        policy_version_id: 'p1',
        entry_count: 2,
        committed_at: committedAt,
      },
    ]),
    attendance_commit_marks: table([
      { ...scope, learner_id: L1, status: 'PRESENT' },
      { ...scope, learner_id: L2, status: 'ABSENT' },
    ]),
    attendance_corrections: table([
      // Stored out of order on purpose: the read must order by version.
      {
        ...scope,
        learner_id: L2,
        version_no: 3,
        status: 'PRESENT',
        corrected_at: new Date('2026-11-12T08:00:00.000Z'),
      },
      {
        ...scope,
        learner_id: L2,
        version_no: 2,
        status: 'EXCUSED',
        corrected_at: new Date('2026-11-11T08:00:00.000Z'),
      },
      // Another tenant's correction naming the same commit and learner.
      {
        ...scope,
        tenant_id: TENANT_B,
        learner_id: L1,
        version_no: 2,
        status: 'LATE',
        corrected_at: new Date('2026-11-13T08:00:00.000Z'),
      },
    ]),
    profiles: table([]),
  };
}

const grant: SchoolCapabilityGrant = {
  organizationId: SCHOOL_A,
  role: 'school_administrator',
  capability: 'BP-ATTENDANCE-PROJECTION-001',
};

const read = (
  prisma: ReturnType<typeof fixture>,
  query: Record<string, unknown>,
) =>
  readCommittedSession(
    prisma as never,
    ACTOR,
    TENANT_A,
    { grants: [grant] },
    SESSION,
    query,
  );

describe('G5.4 committed register lists every mark version (append-only correction)', () => {
  it('lists version 1 (the commit mark) then each correction in version order', async () => {
    const view = await read(fixture(), { include_history: true });
    const [first, second] = view.marks.data;
    expect(first.versions).toEqual([
      {
        version_no: 1,
        status: 'PRESENT',
        recorded_at: committedAt.toISOString(),
      },
    ]);
    expect(second.versions).toEqual([
      {
        version_no: 1,
        status: 'ABSENT',
        recorded_at: committedAt.toISOString(),
      },
      {
        version_no: 2,
        status: 'EXCUSED',
        recorded_at: '2026-11-11T08:00:00.000Z',
      },
      {
        version_no: 3,
        status: 'PRESENT',
        recorded_at: '2026-11-12T08:00:00.000Z',
      },
    ]);
    expect(second.version_no).toBe(3);
    expect(second.committed_status).toBe('ABSENT');
  });

  it("never lists another tenant's correction and scopes the query by tenant and school", async () => {
    const prisma = fixture();
    const view = await read(prisma, { include_history: true });
    expect(view.marks.data[0].versions).toHaveLength(1);
    expect(prisma.attendance_corrections.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT_A,
          organization_id: SCHOOL_A,
          commit_id: COMMIT,
        }),
      }),
    );
  });

  it('keeps the default response shape: no versions key without the flag', async () => {
    const view = await read(fixture(), {});
    expect(view.marks.data).toHaveLength(2);
    expect(view.marks.data.map((mark) => Object.keys(mark))).toEqual([
      ['learner_id', 'committed_status', 'current_status', 'version_no'],
      ['learner_id', 'committed_status', 'current_status', 'version_no'],
    ]);
  });

  it('declares versions in the response DTO so the projection keeps them', async () => {
    const view = await read(fixture(), { include_history: true });
    expect(undeclaredResponseKeys(CommittedSessionViewDto, view)).toEqual([]);
    expect(projectResponse(CommittedSessionViewDto, view)).toEqual(view);
  });

  it('accepts include_history=true from the query string and rejects other text', async () => {
    const ok = plainToInstance(CommittedSessionQueryDto, {
      include_history: 'true',
    });
    expect(await validate(ok)).toEqual([]);
    expect(ok.include_history).toBe(true);
    const bad = plainToInstance(CommittedSessionQueryDto, {
      include_history: 'maybe',
    });
    expect((await validate(bad)).map((e) => e.property)).toContain(
      'include_history',
    );
  });

  it('passes the history flag from the route to the service', async () => {
    const service = { committed: jest.fn().mockResolvedValue({}) };
    const controller = new AttendanceCommitReadController(service as never);
    await controller.committed(
      {
        user: { sub: ACTOR, tenant_id: TENANT_A },
        tenantId: TENANT_A,
        schoolCapabilityGrants: [grant],
      } as never,
      SESSION,
      { include_history: true },
    );
    expect(service.committed).toHaveBeenCalledWith(
      ACTOR,
      TENANT_A,
      { grants: [grant] },
      SESSION,
      { include_history: true },
    );
  });
});
