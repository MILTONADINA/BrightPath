import { GdprService } from './gdpr.service';
import { GdprErasureService } from './gdpr-erasure.service';
import { rightsCaseDedupeKey } from '../privacy-rights/rights-case-policy.helper';

/**
 * DEC-ERASURE (decided 2026-11-18; feature 83 FR-012/FR-013/US-83.11).
 *  - every self-erasure (student, parent, staff) opens a review case; nothing
 *    is deleted immediately;
 *  - the admin erasure route never deletes or soft-deletes attendance, grades
 *    or financial records, and runs only from an approved case;
 *  - staff- and subject-opened cases key on the subject's profile id.
 */
const WRITES = new Set([
  'create',
  'createMany',
  'update',
  'updateMany',
  'upsert',
  'delete',
  'deleteMany',
]);
const RETAINED_MODEL =
  /^(grades|attendance|invoice|payment|fee|student_fee|financial|receipt|ledger|refund|transaction)/;

type Fixtures = Record<string, Record<string, unknown>>;

function recordingPrisma(fixtures: Fixtures = {}) {
  const writes: string[] = [];
  const delegates: Record<string, Record<string, jest.Mock>> = {};
  const delegate = (model: string) => {
    if (!delegates[model]) {
      delegates[model] = new Proxy({} as Record<string, jest.Mock>, {
        get(target, method: string) {
          if (!target[method]) {
            target[method] = jest.fn(async () => {
              if (WRITES.has(method)) writes.push(`${model}.${method}`);
              const fixture = fixtures[model]?.[method];
              if (fixture !== undefined) return fixture;
              if (method === 'findMany') return [];
              if (method === 'count') return 0;
              if (method === 'create') return { id: `${model}-new` };
              if (method.endsWith('Many')) return { count: 0 };
              return null;
            });
          }
          return target[method];
        },
      });
    }
    return delegates[model];
  };
  const prisma: any = new Proxy(
    {},
    {
      get(_t, key: string) {
        if (key === 'then') return undefined;
        if (key === '$transaction') {
          return (work: (tx: unknown) => unknown) => work(prisma);
        }
        if (key === '$queryRaw') {
          return jest.fn(async (q: { sql: string }) =>
            q.sql.includes('authority_generations')
              ? [{ generation: 1n }]
              : q.sql.includes('access_grants')
                ? []
                : [{ id: 'subject-1' }],
          );
        }
        if (key === '$executeRaw') {
          return jest.fn(async () => {
            writes.push('$executeRaw');
            return 0;
          });
        }
        return delegate(key);
      },
    },
  );
  return { prisma, writes, delegates: () => delegates };
}

function services(prisma: any) {
  const erasure = new GdprErasureService(prisma);
  return new GdprService({} as never, {} as never, erasure, prisma);
}

const TENANT = 'tenant-1';
const SUBJECT = 'subject-1';
const ADMIN = {
  actorUserId: 'admin-1',
  organizationScope: { tenantWide: true, organizationIds: [] },
};

describe('DEC-ERASURE self-erasure always opens a review case', () => {
  it('DEC-ERASURE a parent self-erasure opens a case filed under their school and erases nothing', async () => {
    const { prisma, writes } = recordingPrisma({
      students: { findMany: [] },
      user_roles: { findMany: [{ organization_id: 'school-a' }] },
      rights_cases: { create: { id: 'case-parent' } },
    });

    const result = await services(prisma).requestSelfDataErasure(
      'parent-1',
      'please delete me',
      TENANT,
    );

    expect(result).toEqual(
      expect.objectContaining({
        status: 'pending_review',
        caseRef: 'case-parent',
      }),
    );
    expect(writes.sort()).toEqual(['audit_logs.create', 'rights_cases.create']);
    expect(prisma.rights_cases.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organization_id: 'school-a',
          case_type: 'ERASURE',
          requester_authority: 'UNVERIFIED',
          dedupe_key: rightsCaseDedupeKey(TENANT, 'parent-1', 'ERASURE'),
        }),
      }),
    );
  });

  it('DEC-ERASURE a staff member in two schools opens one tenant-level case and erases nothing', async () => {
    const { prisma, writes } = recordingPrisma({
      students: { findMany: [] },
      user_roles: {
        findMany: [
          { organization_id: 'school-a' },
          { organization_id: 'school-b' },
        ],
      },
    });

    await services(prisma).requestSelfDataErasure('staff-1', null, TENANT);

    expect(writes.sort()).toEqual(['audit_logs.create', 'rights_cases.create']);
    expect(
      prisma.rights_cases.create.mock.calls[0][0].data.organization_id,
    ).toBeNull();
  });
});

describe('DEC-ERASURE admin erasure runs only from an approved case and retains statutory records', () => {
  const approvedFor = (
    subject: string,
    organizationId: string | null = null,
  ) => ({
    organization_id: organizationId,
    dedupe_key: rightsCaseDedupeKey(TENANT, subject, 'ERASURE'),
    subject_ref: null,
  });
  const learnerFixtures = (caseRow: unknown): Fixtures => ({
    rights_cases: { findFirst: caseRow },
    user_roles: { findFirst: { id: 'role-1' } },
    profiles: { findFirst: { id: SUBJECT } },
    students: { findMany: [{ id: 'student-1' }] },
    tenants: { findUnique: { timezone: 'UTC' } },
  });

  it('DEC-ERASURE refuses to run when no approved case exists and writes nothing', async () => {
    const { prisma, writes } = recordingPrisma(learnerFixtures(null));

    await expect(
      services(prisma).requestDataErasure(
        SUBJECT,
        null,
        TENANT,
        ADMIN,
        'case-x',
      ),
    ).rejects.toThrow(/approved erasure case/);
    expect(writes).toEqual([]);
    expect(prisma.rights_cases.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'case-x',
          tenant_id: TENANT,
          case_type: 'ERASURE',
          status: 'FULFILLING',
          decision: { in: ['GRANTED', 'PARTIAL'] },
        }),
      }),
    );
  });

  it('DEC-ERASURE refuses an approved case that belongs to a different person', async () => {
    const { prisma, writes } = recordingPrisma(
      learnerFixtures(approvedFor('someone-else')),
    );

    await expect(
      services(prisma).requestDataErasure(
        SUBJECT,
        null,
        TENANT,
        ADMIN,
        'case-1',
      ),
    ).rejects.toThrow(/approved erasure case/);
    expect(writes).toEqual([]);
  });

  it('DEC-ERASURE a school-scoped handler cannot run a tenant-level case', async () => {
    const { prisma, writes } = recordingPrisma(
      learnerFixtures(approvedFor(SUBJECT)),
    );
    const schoolAdmin = {
      actorUserId: 'admin-2',
      organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
    };
    // The subject-organization guard is satisfied; only the case scope fails.
    prisma.user_roles.findMany.mockResolvedValue([
      { organization_id: 'school-a' },
    ]);

    await expect(
      services(prisma).requestDataErasure(
        SUBJECT,
        null,
        TENANT,
        schoolAdmin,
        'case-1',
      ),
    ).rejects.toThrow(/approved erasure case/);
    expect(writes).toEqual([]);
  });

  it('DEC-ERASURE an approved case erases non-statutory data and never writes attendance, grades or financial records', async () => {
    const { prisma, writes } = recordingPrisma(
      learnerFixtures(approvedFor(SUBJECT)),
    );

    const result = await services(prisma).requestDataErasure(
      SUBJECT,
      'approved',
      TENANT,
      ADMIN,
      'case-1',
    );

    expect(result.retained).toEqual(['attendance', 'grades', 'financial']);
    expect(writes).toContain('students.updateMany');
    expect(writes).toContain('student_medical_records.deleteMany');
    const retainedWrites = writes.filter((w) => RETAINED_MODEL.test(w));
    expect(retainedWrites).toEqual([]);
    expect(result.counts).not.toHaveProperty('gradesSoftDeleted');
    expect(result.counts).not.toHaveProperty('attendanceSoftDeleted');
  });

  it('DEC-ERASURE a verified case naming the learner row the profile owns is accepted', async () => {
    const { prisma } = recordingPrisma({
      ...learnerFixtures({
        organization_id: null,
        dedupe_key: 'claim-key',
        subject_ref: 'student-1',
      }),
    });
    prisma.students.findFirst.mockResolvedValue({ id: 'student-1' });

    await expect(
      services(prisma).requestDataErasure(
        SUBJECT,
        null,
        TENANT,
        ADMIN,
        'case-1',
      ),
    ).resolves.toEqual(expect.objectContaining({ success: true }));
    expect(prisma.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'student-1', tenant_id: TENANT, profile_id: SUBJECT },
      }),
    );
  });
});
