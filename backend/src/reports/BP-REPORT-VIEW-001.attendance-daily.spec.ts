import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import { ReportProjectionController } from './report-projection.controller';
import { ReportProjectionModule } from './report-projection.module';
import {
  ReportProjectionService,
  type ReportCaller,
} from './report-projection.service';
import { clearReportProjectionsForTest } from './report-projection.registry';

/**
 * List A row 43 (BP-REPORT-VIEW-001, FIRST_SCHOOL_PORTAL_V1): the
 * attendance-daily projection is registered by the reports module and, with
 * its report_projection_versions row in force, a granted school administrator
 * receives one LIVE page of per-session counts predicated on the session
 * tenant AND the granted schools. Feature 31 FR-013: UNMARKED never counts as
 * absence; the latest correction supersedes the commit mark. The in-memory
 * store evaluates every where clause, so a missing predicate leaks rows.
 */
type Row = Record<string, unknown>;
type Cond = { in?: unknown[]; gte?: unknown; lte?: unknown };

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    const value = row[key];
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as Cond;
      if (c.in && !c.in.includes(value)) return false;
      if (c.gte !== undefined && !((value as string) >= (c.gte as string))) {
        return false;
      }
      if (c.lte !== undefined && !((value as Date) <= (c.lte as Date))) {
        return false;
      }
      return true;
    }
    return value === cond;
  });
}

function table(rows: Row[], seen: Row[]) {
  return {
    findMany: jest.fn(
      (args: { where?: Row; take?: number; orderBy?: unknown }) => {
        seen.push(args.where ?? {});
        let out = rows.filter((r) => matches(r, args.where));
        if (JSON.stringify(args.orderBy ?? '').includes('"id"')) {
          out = [...out].sort((a, b) =>
            (a.id as string).localeCompare(b.id as string),
          );
        }
        if (JSON.stringify(args.orderBy ?? '').includes('version_no')) {
          out = [...out].sort(
            (a, b) => (a.version_no as number) - (b.version_no as number),
          );
        }
        return Promise.resolve(out.slice(0, args.take ?? out.length));
      },
    ),
  };
}

const T = 't-a';
const T_OTHER = 't-b';
const A = 'school-a';
const A2 = 'school-a2';
const past = new Date('2026-11-20T07:00:00Z');

function store(
  versions: Row[] = [
    {
      projection: 'attendance-daily',
      version: '1',
      rule_version: 'attendance-daily-r1',
      effective_from: past,
    },
  ],
) {
  const seen: Row[] = [];
  const s = (id: string, tenant: string, org: string) => ({
    id,
    tenant_id: tenant,
    organization_id: org,
    cohort_id: 'c-1',
    session_date: new Date('2026-11-20T00:00:00Z'),
    configured_session_id: 'morning',
    policy_version_id: 'pv-1',
    opened_at: past,
  });
  const scoped = (tenant: string, org: string, extra: Row) => ({
    tenant_id: tenant,
    organization_id: org,
    ...extra,
  });
  const prisma = {
    report_projection_versions: {
      findFirst: jest.fn((args: { where: { projection: string } }) =>
        Promise.resolve(
          versions.find((v) => v.projection === args.where.projection) ?? null,
        ),
      ),
    },
    tenants: {
      findUnique: jest.fn(() =>
        Promise.resolve({ timezone: 'Africa/Nairobi' }),
      ),
    },
    attendance_sessions: table(
      [
        s('s-1', T, A),
        s('s-2', T, A),
        s('s-sib', T, A2),
        s('s-foreign', T_OTHER, A),
        { ...s('s-later', T, A), opened_at: new Date(Date.now() + 3_600_000) },
      ],
      seen,
    ),
    attendance_session_marks: table(
      [
        scoped(T, A, { session_id: 's-1', learner_id: 'L1' }),
        scoped(T, A, { session_id: 's-1', learner_id: 'L2' }),
        scoped(T, A, { session_id: 's-1', learner_id: 'L3' }),
        scoped(T, A, { session_id: 's-2', learner_id: 'L1' }),
        scoped(T, A2, { session_id: 's-sib', learner_id: 'L9' }),
      ],
      seen,
    ),
    attendance_commits: table(
      [
        scoped(T, A, {
          id: 'k-1',
          session_id: 's-1',
          policy_version_id: 'pv-1',
          committed_at: past,
        }),
        scoped(T, A2, {
          id: 'k-sib',
          session_id: 's-sib',
          policy_version_id: 'pv-9',
          committed_at: past,
        }),
      ],
      seen,
    ),
    attendance_commit_marks: table(
      [
        scoped(T, A, {
          commit_id: 'k-1',
          session_id: 's-1',
          learner_id: 'L1',
          status: 'PRESENT',
        }),
        scoped(T, A, {
          commit_id: 'k-1',
          session_id: 's-1',
          learner_id: 'L2',
          status: 'ABSENT',
        }),
        scoped(T, A, {
          commit_id: 'k-1',
          session_id: 's-1',
          learner_id: 'L3',
          status: 'ABSENT',
        }),
        scoped(T, A2, {
          commit_id: 'k-sib',
          session_id: 's-sib',
          learner_id: 'L9',
          status: 'ABSENT',
        }),
      ],
      seen,
    ),
    attendance_corrections: table(
      [
        scoped(T, A, {
          commit_id: 'k-1',
          learner_id: 'L2',
          status: 'EXCUSED',
          version_no: 2,
          policy_version_id: 'pv-1',
          corrected_at: past,
        }),
      ],
      seen,
    ),
  };
  const typed: PrismaService = prisma as never;
  return { prisma: typed, seen };
}

const admin: ReportCaller = {
  principalId: 'admin-1',
  tenantId: T,
  organizationIds: [A],
  capabilities: ['report.view.attendance-daily'],
  resourceAuthorities: [],
};

function boot(): void {
  new ReportProjectionModule().onModuleInit();
}

describe('BP-REPORT-VIEW-001 list A row 43: the attendance-daily report projection', () => {
  afterEach(() => clearReportProjectionsForTest());

  it('BP-REPORT-VIEW-001: the reports module registers attendance-daily, so a granted administrator gets a LIVE page of session rows instead of the neutral 404', async () => {
    const { prisma } = store();
    boot();
    boot(); // idempotent: a second module init registers nothing twice
    const view = await new ReportProjectionService(prisma).view(
      admin,
      'attendance-daily',
      { limit: 25 },
    );
    expect(view.projection).toBe('attendance-daily');
    expect(view.version).toBe('1');
    expect(view.rule_version).toBe('attendance-daily-r1');
    expect(view.consistency.label).toBe('LIVE');
    expect(view.consistency.complete_exact_cohort).toBe(false);
    expect(view.result.shape).toBe('NETWORK_PAGE');
    const rows = view.result.shape === 'NETWORK_PAGE' ? view.result.rows : [];
    expect(rows.map((r) => r.id)).toEqual(['s-1', 's-2']);
    expect(rows.every((r) => r.source_organization_id === A)).toBe(true);
  });

  it('BP-REPORT-VIEW-001 / feature 31 FR-013: counts use the current marks, UNMARKED is never absence, no rate is invented and no learner id leaves the server', async () => {
    const { prisma } = store();
    boot();
    const view = await new ReportProjectionService(prisma).view(
      admin,
      'attendance-daily',
      {},
    );
    const rows = view.result.shape === 'NETWORK_PAGE' ? view.result.rows : [];
    expect(rows[0].detail).toMatchObject({
      session_date: '2026-11-20',
      timezone: 'Africa/Nairobi',
      register: 'COMMITTED',
      present: 1,
      absent: 1,
      excused: 1,
      unmarked: 0,
      counted_marks: 3,
      corrected_marks: 1,
      policy_version_id: 'pv-1',
      policy_changed: false,
      attended_rate: 'NOT_COMPUTED',
      unmarked_treatment: 'EXCLUDED_NOT_ABSENT',
      decision_use: 'NONE',
    });
    expect(rows[1].detail).toMatchObject({
      register: 'NOT_COMMITTED',
      absent: 0,
      unmarked: 1,
      counted_marks: 0,
    });
    expect(JSON.stringify(view)).not.toMatch(/"L[0-9]"/);
  });

  it("BP-REPORT-VIEW-001: a principal of another tenant sees none of this tenant's sessions", async () => {
    const { prisma, seen } = store();
    boot();
    const view = await new ReportProjectionService(prisma).view(
      { ...admin, tenantId: T_OTHER },
      'attendance-daily',
      {},
    );
    const rows = view.result.shape === 'NETWORK_PAGE' ? view.result.rows : [];
    expect(rows.map((r) => r.id)).toEqual(['s-foreign']);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((w) => w.tenant_id === T_OTHER)).toBe(true);
  });

  it("BP-REPORT-VIEW-001: a sibling school's sessions, counts and marks never reach a principal granted only school A", async () => {
    const { prisma, seen } = store();
    boot();
    const view = await new ReportProjectionService(prisma).view(
      admin,
      'attendance-daily',
      {},
    );
    expect(JSON.stringify(view)).not.toContain('s-sib');
    const sourceReads = seen.filter((w) => 'tenant_id' in w);
    expect(sourceReads.length).toBeGreaterThanOrEqual(5);
    for (const where of sourceReads) {
      expect(where.tenant_id).toBe(T);
      expect(where.organization_id).toEqual({ in: [A] });
    }
  });

  it('BP-REPORT-VIEW-001: a principal without the capability, or with a grant that does not hold BP-REPORT-VIEW-001, gets the neutral 404', async () => {
    const { prisma } = store();
    boot();
    const service = new ReportProjectionService(prisma);
    const err = await service
      .view({ ...admin, capabilities: [] }, 'attendance-daily', {})
      .catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    const controller = new ReportProjectionController(service);
    const req: SchoolCapabilityRequest = {
      user: { sub: 'u-1', tenant_id: T },
      organizationScope: { tenantWide: false, organizationIds: [A] },
      schoolCapabilityGrants: [{ capability: 'BP-AUDIT-SEARCH-001' }],
    } as never;
    const viaRoute = await controller
      .view({ projection: 'attendance-daily' }, {}, req)
      .catch((e: unknown) => e);
    expect((viaRoute as DomainException).code).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
  });

  it('BP-REPORT-VIEW-001: a registered projection without a version row in force still answers the neutral 404', async () => {
    const { prisma } = store([]);
    boot();
    const err = await new ReportProjectionService(prisma)
      .view(admin, 'attendance-daily', {})
      .catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });

  it('BP-REPORT-VIEW-001: a session opened after the as-of instant is outside the cohort, and a page cap is labelled CAPPED with a bound cursor', async () => {
    const { prisma } = store();
    boot();
    const service = new ReportProjectionService(prisma);
    const first = await service.view(admin, 'attendance-daily', { limit: 1 });
    expect(first.consistency.labels).toContain('CAPPED');
    expect(first.meta.hasMore).toBe(true);
    const cursor = first.meta.nextCursor ?? undefined;
    const second = await service.view(admin, 'attendance-daily', {
      limit: 1,
      cursor,
    });
    const rows =
      second.result.shape === 'NETWORK_PAGE' ? second.result.rows : [];
    expect(rows.map((r) => r.id)).toEqual(['s-2']);
    expect(second.meta.hasMore).toBe(false);
  });
});
