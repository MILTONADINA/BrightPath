import { randomUUID } from 'node:crypto';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { issueRoleGrant } from '../auth/role-grants/role-grant-issue.helper';
import {
  actor,
  ADMIN,
  asRoot,
  grantPrisma,
  grantStoreFake,
  issueBody,
  NOW,
  OPERATOR,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedOperator,
  STAFF,
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import {
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { prismaPromise } from '../common/testing/prisma-sql.spec-helper';
import { ReportProjectionController } from '../reports/report-projection.controller';
import { ReportProjectionModule } from '../reports/report-projection.module';
import { clearReportProjectionsForTest } from '../reports/report-projection.registry';
import { ReportProjectionService } from '../reports/report-projection.service';
import {
  StagingUxOperationGrants,
  StagingUxReleaseCatalogue,
} from '../ux-journeys/staging-release-catalogue.adapter';
import { UxJourneysCapabilitiesService } from '../ux-journeys/ux-journeys-capabilities.service';
import {
  meanScorePostgres,
  type MeanScorePostgres,
} from './mean-score-report.pglite.spec-helper';

/**
 * Feature 01 FR-020 (BP-REPORT-VIEW-001, journey J008 mean score): the
 * GET /reports/assessment-mean-scores projection. The real route metadata
 * drives the real guard over a grant written by the role grant operation, and
 * the real SQL runs on PostgreSQL.
 */
const NAME = 'assessment-mean-scores';
const id = (n: number) =>
  `aa000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SUBJECT = id(900);

let pg: MeanScorePostgres;

async function grade(input: {
  assessment: string;
  value: string | null;
  max?: string;
  state?: 'PUBLISHED' | 'WITHDRAWN';
  tenant?: string;
  school?: string;
  draftOnTop?: string;
}) {
  const tenant = input.tenant ?? TENANT_A;
  const school = input.school ?? SCHOOL_A;
  const learner = randomUUID();
  const version = randomUUID();
  const insert = `INSERT INTO public.grade_versions
    (id, tenant_id, organization_id, assessment_id, learner_id, state, value, max_value)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`;
  const base = [tenant, school, input.assessment, learner];
  await pg.query(insert, [
    version,
    ...base,
    'PUBLISHED',
    input.value,
    input.max ?? '100',
  ]);
  if (input.draftOnTop) {
    await pg.query(insert, [
      randomUUID(),
      ...base,
      'DRAFT',
      input.draftOnTop,
      '100',
    ]);
  }
  await pg.query(
    `INSERT INTO public.grade_current_projections
      (tenant_id, organization_id, assessment_id, learner_id, state, current_version_id)
      VALUES ($1,$2,$3,$4,$5,$6)`,
    [...base, input.state ?? 'PUBLISHED', version],
  );
}

async function definition(assessment: string, component: string) {
  await pg.query(
    `INSERT INTO public.assessment_definitions VALUES ($1,$2,$3,$4,$5)`,
    [assessment, TENANT_A, SCHOOL_A, SUBJECT, component],
  );
}

async function seedSchoolFacts() {
  await pg.query(`INSERT INTO public.subjects VALUES ($1,$2,'Mathematics')`, [
    SUBJECT,
    TENANT_A,
  ]);
  // 1: two scored, one not entered, one withdrawn, a draft over a published one.
  await definition(id(1), 'CAT-1');
  await grade({ assessment: id(1), value: '72.5', draftOnTop: '1' });
  await grade({ assessment: id(1), value: '80' });
  await grade({ assessment: id(1), value: null });
  await grade({ assessment: id(1), value: '10', state: 'WITHDRAWN' });
  // Another school and another tenant naming the same assessment id.
  await grade({ assessment: id(1), value: '0', school: SCHOOL_A2 });
  await grade({
    assessment: id(1),
    value: '0',
    tenant: TENANT_B,
    school: SCHOOL_B,
  });
  // 2: different maxima. 3: nothing entered.
  await grade({ assessment: id(2), value: '40', max: '50' });
  await grade({ assessment: id(2), value: '40', max: '100' });
  await grade({ assessment: id(3), value: null });
  // 4: half-up rounding, named by a legacy assessment row.
  await pg.query(
    `INSERT INTO public.assessments VALUES ($1,$2,$3,$4,'End term paper',NULL)`,
    [id(4), TENANT_A, SCHOOL_A, SUBJECT],
  );
  await grade({ assessment: id(4), value: '70' });
  await grade({ assessment: id(4), value: '70.01' });
  // 5: a deleted assessment is not reported.
  await pg.query(
    `INSERT INTO public.assessments VALUES ($1,$2,$3,$4,'Removed paper',now())`,
    [id(5), TENANT_A, SCHOOL_A, SUBJECT],
  );
  await grade({ assessment: id(5), value: '55' });
}

/** Grant store, the real guard and the real route over PostgreSQL rows. */
function school() {
  const db = grantStoreFake();
  seedOperator(db);
  const prisma = grantPrisma(db);
  jest
    .spyOn(prisma.organizations, 'findMany')
    .mockImplementation(
      jest.fn().mockImplementation(db.organizations.findMany),
    );
  jest
    .spyOn(prisma.access_grant_revocations, 'findMany')
    .mockImplementation(
      jest.fn().mockImplementation(db.access_grant_revocations.findMany),
    );
  jest.spyOn(prisma.report_projection_versions, 'findFirst').mockImplementation(
    jest
      .fn()
      .mockImplementation(async (args: { where: { projection: string } }) => {
        const rows = await pg.query(
          `SELECT version, rule_version FROM public.report_projection_versions
            WHERE projection = $1 AND effective_from <= now()
            ORDER BY effective_from DESC, version DESC LIMIT 1`,
          [args.where.projection],
        );
        return rows[0] ?? null;
      }),
  );
  jest.spyOn(prisma, '$queryRaw').mockImplementation((sql) => {
    if (!('values' in sql) || !('text' in sql))
      throw new Error('Expected a Prisma.sql statement');
    return prismaPromise(() => pg.query(sql.text, sql.values));
  });
  const guard = new SchoolCapabilityGuard(new Reflector(), prisma);
  const controller = new ReportProjectionController(
    new ReportProjectionService(prisma),
  );
  async function view(
    principal: string,
    query: { limit?: number; cursor?: string } = {},
  ) {
    const req: SchoolCapabilityRequest = {
      user: { sub: principal, tenant_id: TENANT_A },
    };
    await guard.canActivate(
      new ExecutionContextHost(
        [req],
        ReportProjectionController,
        ReportProjectionController.prototype.view,
      ),
    );
    return controller.view({ projection: NAME }, query, req);
  }
  const grantAdministrator = () =>
    issueRoleGrant(
      asRoot(db),
      actor(OPERATOR),
      issueBody({
        principal_id: ADMIN,
        role: 'school_administrator',
        tenant_id: TENANT_A,
      }),
      NOW,
    );
  return { db, prisma, view, grantAdministrator };
}

function detailsOf(
  report: Awaited<ReturnType<ReportProjectionController['view']>>,
) {
  if (report.result.shape !== 'NETWORK_PAGE')
    throw new Error(`Unexpected shape ${report.result.shape}`);
  return report.result.rows;
}

describe('FR-020 school mean score report (BP-REPORT-VIEW-001)', () => {
  beforeAll(async () => {
    pg = meanScorePostgres();
    await pg.ready();
    await seedSchoolFacts();
  }, 60_000);
  afterAll(() => pg.close());
  beforeEach(() => new ReportProjectionModule().onModuleInit());
  afterEach(() => clearReportProjectionsForTest());

  it('FR-020-AC-001: an administrator granted through the role grant operation reads counts and the mean of published values', async () => {
    const s = school();
    await s.grantAdministrator();

    const rows = detailsOf(await s.view(ADMIN));

    const row = (n: number) => `${id(n)}:${SCHOOL_A}`;
    expect(rows.map((r) => r.id)).toEqual([row(1), row(2), row(3), row(4)]);
    expect(rows[0]).toEqual({
      id: row(1),
      source_organization_id: SCHOOL_A,
      currency: null,
      amount: null,
      detail: {
        assessment_name: 'CAT-1',
        subject_name: 'Mathematics',
        published_count: 3,
        scored_count: 2,
        not_entered_count: 1,
        max_value: '100',
        mean_score: '76.25',
        mean_status: 'CALCULATED',
        mean_rounding: 'HALF_UP_2DP',
        decision_use: 'NONE',
        department_name: null,
        department_mean_score: null,
        department_mean_status: null,
      },
    });
    expect(rows[3].detail).toEqual(
      expect.objectContaining({
        assessment_name: 'End term paper',
        mean_score: '70.01',
      }),
    );
  });

  it('FR-020-AC-001: the grant that opens the report is the one GET /me/capabilities lists where the release names it', async () => {
    const s = school();
    await s.grantAdministrator();
    const release = new Set(['BP-REPORT-VIEW-001'] as const);
    const capabilities = new UxJourneysCapabilitiesService(
      new StagingUxReleaseCatalogue(release),
      new StagingUxOperationGrants(s.prisma, release),
    );

    const projection = await capabilities.project(TENANT_A, ADMIN, {
      surface: 'portal',
    });

    expect(projection.items.map((item) => item.operation_id)).toEqual([
      'BP-REPORT-VIEW-001',
    ]);
    expect(detailsOf(await s.view(ADMIN))).toHaveLength(4);
  });

  it('FR-020-AC-002: no grant is refused, and another school or tenant never enters a count, mean or row', async () => {
    const s = school();
    await s.grantAdministrator();

    await expect(s.view(STAFF)).rejects.toBeInstanceOf(ForbiddenException);
    const rows = detailsOf(await s.view(ADMIN));

    expect(new Set(rows.map((r) => r.source_organization_id))).toEqual(
      new Set([SCHOOL_A]),
    );
    // The sibling school and tenant B each hold a published 0 on assessment 1.
    expect(rows[0].detail).toEqual(
      expect.objectContaining({ published_count: 3, mean_score: '76.25' }),
    );
  });

  it('FR-020-AC-003: mixed maxima or nothing entered show no mean and say why', async () => {
    const s = school();
    await s.grantAdministrator();

    const rows = detailsOf(await s.view(ADMIN));

    expect(rows[1].detail).toEqual(
      expect.objectContaining({
        scored_count: 2,
        mean_score: null,
        max_value: null,
        mean_status: 'MIXED_MAXIMUM',
      }),
    );
    expect(rows[2].detail).toEqual(
      expect.objectContaining({
        scored_count: 0,
        not_entered_count: 1,
        mean_score: null,
        mean_status: 'NO_ENTERED_VALUE',
      }),
    );
  });

  it('FR-020: keyset pages walk every assessment in every granted school exactly once', async () => {
    const s = school();
    await s.grantAdministrator();
    await issueRoleGrant(
      asRoot(s.db),
      actor(OPERATOR),
      issueBody({
        principal_id: ADMIN,
        role: 'school_administrator',
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A2,
      }),
      NOW,
    );

    const seen: string[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 10; page += 1) {
      const report = await s.view(ADMIN, { limit: 1, cursor });
      if (!('hasMore' in report.meta)) throw new Error('Expected a page');
      seen.push(...detailsOf(report).map((r) => r.id));
      cursor = report.meta.nextCursor ?? undefined;
      if (!report.meta.hasMore) break;
    }

    // Assessment 1 is published in both granted schools: two rows, not one.
    expect(seen).toEqual([
      `${id(1)}:${SCHOOL_A}`,
      `${id(1)}:${SCHOOL_A2}`,
      `${id(2)}:${SCHOOL_A}`,
      `${id(3)}:${SCHOOL_A}`,
      `${id(4)}:${SCHOOL_A}`,
    ]);
  });
});

describe('FR-023 department mean score on the school report (BP-REPORT-VIEW-001)', () => {
  const SCIENCES = id(950);
  const ELSEWHERE = id(951);
  const PHYSICS = id(901);
  const BIOLOGY = id(902);

  beforeAll(async () => {
    pg = meanScorePostgres();
    await pg.ready();
    await seedSchoolFacts();
    await seedDepartments();
  }, 60_000);
  afterAll(() => pg.close());
  beforeEach(() => new ReportProjectionModule().onModuleInit());
  afterEach(() => clearReportProjectionsForTest());

  async function seedDepartments() {
    const department = `INSERT INTO public.departments VALUES ($1,$2,$3,$4)`;
    await pg.query(department, [SCIENCES, TENANT_A, SCHOOL_A, 'Sciences']);
    // A department of the sibling school never names a row of school A.
    await pg.query(department, [ELSEWHERE, TENANT_A, SCHOOL_A2, 'Elsewhere']);
    const subject = `INSERT INTO public.subjects VALUES ($1,$2,$3,$4)`;
    await pg.query(subject, [PHYSICS, TENANT_A, 'Physics', SCIENCES]);
    await pg.query(subject, [BIOLOGY, TENANT_A, 'Biology', ELSEWHERE]);
    const paper = `INSERT INTO public.assessments VALUES ($1,$2,$3,$4,$5,NULL)`;
    await pg.query(paper, [id(6), TENANT_A, SCHOOL_A, PHYSICS, 'Mechanics']);
    await pg.query(paper, [id(7), TENANT_A, SCHOOL_A, PHYSICS, 'Optics']);
    await pg.query(paper, [id(8), TENANT_A, SCHOOL_A, BIOLOGY, 'Cells']);
    await grade({ assessment: id(6), value: '50' });
    await grade({ assessment: id(6), value: '60' });
    // A mean of the two assessment means would be 62.50; the mean of values is 60.
    await grade({ assessment: id(7), value: '70' });
    await grade({ assessment: id(6), value: '0', school: SCHOOL_A2 });
    await grade({ assessment: id(8), value: '30' });
  }

  const named = (
    rows: ReturnType<typeof detailsOf>,
    assessment: number,
  ): Record<string, unknown> | undefined =>
    rows.find((r) => r.id === `${id(assessment)}:${SCHOOL_A}`)?.detail;

  it('FR-023-AC-001: a grant holder reads the department mean over every published value, not a mean of means', async () => {
    const s = school();
    await s.grantAdministrator();

    const rows = detailsOf(await s.view(ADMIN));

    for (const assessment of [6, 7]) {
      expect(named(rows, assessment)).toEqual(
        expect.objectContaining({
          department_name: 'Sciences',
          department_mean_score: '60.00',
          department_mean_status: 'CALCULATED',
        }),
      );
    }
  });

  it('FR-023-AC-001: a page holding one assessment still states the whole department', async () => {
    const s = school();
    await s.grantAdministrator();

    let cursor: string | undefined;
    const seen: unknown[] = [];
    do {
      const report = await s.view(ADMIN, { limit: 1, cursor });
      for (const row of detailsOf(report)) {
        if (row.detail.department_name === 'Sciences') {
          seen.push(row.detail.department_mean_score);
        }
      }
      cursor = report.meta.nextCursor ?? undefined;
    } while (cursor);

    expect(seen).toEqual(['60.00', '60.00']);
  });

  it('FR-023-AC-002: no grant is refused, and another school department names nothing', async () => {
    const s = school();
    await s.grantAdministrator();

    await expect(s.view(STAFF)).rejects.toBeInstanceOf(ForbiddenException);
    const rows = detailsOf(await s.view(ADMIN));

    expect(named(rows, 8)).toEqual(
      expect.objectContaining({
        department_name: null,
        department_mean_score: null,
        department_mean_status: null,
      }),
    );
  });
});
