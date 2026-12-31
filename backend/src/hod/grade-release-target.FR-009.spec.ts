import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import * as grantStore from '../auth/role-grants/school-capability-grants.helper';
import { GradesAssessmentsWorkflowService } from '../grades/grades-assessments-workflow.service';
import { GradesGradingService } from '../grades/grades-grading.service';
import { GradesWorkflowController } from '../grades/grades-workflow.controller';
import {
  dispatchReleaseGrades,
  dispatchVerifyAsExamOfficer,
} from '../grades/grades-verification-dispatch.helper';
import { resolveAssessmentStatusPatch } from '../assessments/assessment-status-patch.helper';
import {
  GRADE_PUBLISH_CAPABILITIES,
  gradeStatusEdgeCapabilities,
  isGradeReleaseEdge,
} from './hod-grade-verify-capability.helper';

/**
 * The legacy grade RELEASE routes. Each stamps verified_by / verified_at on the
 * assessment's not-yet-verified grades (approval evidence) and makes them the
 * published value, so each needs BOTH list A capabilities in the school of the
 * assessment's subject department:
 *
 *   feature 01 FR-009 (BP-GRADE-PUBLISH-001): "The platform MUST publish one
 *     approved grade version to its exact authorized audience (authorized
 *     staff only in FIRST_SCHOOL_PORTAL_V1)."
 *   feature 01 FR-008 (BP-GRADE-APPROVE-001): "omitting a stage MUST never
 *     auto-approve it."  Write scope: "none implies another; a role label or
 *     rank (`teacher`, `hod`, `exam_officer`, `principal`) grants none".
 *   feature 01 FR-014: "A grade's submitter MUST NOT approve their own grade;
 *     publication MUST be an explicit act to the school's authorized staff
 *     only".
 *
 *   1. POST /grades/assessments/:id/release
 *   2. POST /grades/assessments/:id/verify-exam-officer (approve, and decline)
 *   3. PATCH /grades/assessments/:id/status and PATCH /assessments/:id/status
 *      verified -> released
 *   4. PATCH /grades/assessments/publish (assessment batch)
 *
 * The fake database applies every where-predicate it is given (the same
 * interpreter as grade-review-target.FR-014.spec.ts), so a dropped tenant,
 * school, window, revocation or author predicate changes the outcome.
 */

// The read scope of ensureExists is a separate, already-covered control.
jest.mock('../assessments/assessment-read.helper', () => ({
  ...jest.requireActual<object>('../assessments/assessment-read.helper'),
  assertAssessmentReadable: jest.fn().mockResolvedValue(undefined),
}));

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
    count: jest.fn((args: { where?: Row }) =>
      Promise.resolve(pick({ where: args.where }).length),
    ),
    findMany: jest.fn((args: { where?: Row; take?: number }) =>
      Promise.resolve(pick(args)),
    ),
    findFirst: jest.fn((args: { where?: Row }) =>
      Promise.resolve(pick({ ...args, take: 1 })[0] ?? null),
    ),
    updateMany: jest.fn((args: { where: Row; data: Row }) => {
      const hit = pick({ where: args.where });
      for (const r of hit) Object.assign(r, args.data);
      return Promise.resolve({ count: hit.length });
    }),
  };
}

const T = 'tenant-A';
const T2 = 'tenant-B';
const ORG_A = 'org-A';
const ORG_B = 'org-B';
const DAY = 86_400_000;
const past = new Date(Date.now() - 10 * DAY);
const yesterday = new Date(Date.now() - DAY);
const RELEASER = 'releaser-user';
const AUTHOR = 'teacher-of-record';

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

const subject = (tenant: string, org: string | null) => ({
  tenant_id: tenant,
  department_id: `dept-${org ?? 'none'}`,
  departments: { tenant_id: tenant, organization_id: org },
});

/** Verified assessments: school A, sibling school B, no school, tenant B, own. */
const ASSESSMENTS: Array<[string, string, string | null]> = [
  ['as-AV', T, ORG_A],
  ['as-AV2', T, ORG_A],
  ['as-BV', T, ORG_B],
  ['as-NV', T, null],
  ['as-TV', T2, 'org-X'],
  ['as-ownV', T, ORG_A],
];

const GRADES: Array<[string, string, string | null, string, string]> = [
  ['g-A1', T, ORG_A, 'as-AV', AUTHOR],
  ['g-A2', T, ORG_A, 'as-AV2', AUTHOR],
  ['g-B1', T, ORG_B, 'as-BV', AUTHOR],
  ['g-N1', T, null, 'as-NV', AUTHOR],
  ['g-T1', T2, 'org-X', 'as-TV', AUTHOR],
  ['g-ownV', T, ORG_A, 'as-ownV', RELEASER],
];

function world(input: { grants?: Row[]; revoked?: string[] } = {}) {
  const assessments = table(
    ASSESSMENTS.map(([id, tenant, org]) => ({
      id,
      tenant_id: tenant,
      status: 'verified',
      subject_id: `subject-${org ?? 'none'}`,
      class_section_id: null,
      organization_id: org,
      subjects: subject(tenant, org),
    })),
  );
  const db = {
    organizations: table(
      [
        [ORG_A, T],
        [ORG_B, T],
        ['org-X', T2],
      ].map(([id, tenant]) => ({
        id,
        tenant_id: tenant,
        type: 'school',
        is_active: true,
        archived_at: null,
      })),
    ),
    access_grants: table(input.grants ?? []),
    access_grant_revocations: table(
      (input.revoked ?? []).map((id) => ({ tenant_id: T, grant_id: id })),
    ),
    assessments,
    grades: table(
      GRADES.map(([id, tenant, org, assessment, author]) => ({
        id,
        tenant_id: tenant,
        assessment_id: assessment,
        deleted_at: null,
        verified_at: null,
        entered_by: author,
        organization_id: org,
        subjects: subject(tenant, org),
      })),
    ),
    // The batch publish row lock: tenant first, then the requested ids.
    $queryRaw: jest.fn((sql: { values: unknown[] }) => {
      const [tenant, ...ids] = sql.values;
      return Promise.resolve(
        assessments.rows
          .filter((r) => r.tenant_id === tenant && ids.includes(r.id))
          .map((r) => ({ id: r.id, status: r.status })),
      );
    }),
    $transaction: jest.fn((work: (tx: unknown) => unknown) =>
      Promise.resolve(work(db)),
    ),
  };
  const audit = {
    record: jest.fn().mockResolvedValue(undefined),
    log: jest.fn(),
  };
  return {
    db,
    workflow: new GradesAssessmentsWorkflowService(db as never, audit as never),
    grading: new GradesGradingService(db as never, {} as never, audit as never),
  };
}

type World = ReturnType<typeof world>;

async function outcome(work: Promise<unknown>): Promise<unknown> {
  return work.then(
    () => 'ok',
    (e: unknown) => e,
  );
}

async function refusedNotPermitted(work: Promise<unknown>) {
  const error = await outcome(work);
  expect(error).toBeInstanceOf(DomainException);
  const domain = error as DomainException;
  expect(domain.code).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
  expect(domain.getStatus()).toBe(403);
  // INV-AUTHZ-048: the refusal names no role and no protected identifier.
  expect(JSON.stringify(domain.getResponse())).not.toMatch(
    /hod|teacher|admin|principal|exam|dept-|org-|grant-|as-|g-/i,
  );
}

/** The HTTP answer a caller sees: status code plus body. */
async function answer(work: Promise<unknown>): Promise<string> {
  const error = await outcome(work);
  expect(error).toBeInstanceOf(Error);
  const http = error as NotFoundException;
  return JSON.stringify([http.getStatus(), http.getResponse()]);
}

const written = (w: World) =>
  w.db.assessments.updateMany.mock.calls.length > 0 ||
  w.db.grades.updateMany.mock.calls.length > 0;

interface Route {
  name: string;
  run: (w: World, target: string, who?: string) => Promise<unknown>;
  /** Whether an admitted call writes (the exam-officer decline writes nothing). */
  writes: boolean;
  /**
   * False for the generic status routes: they must read the row's current
   * status to know whether the edge is a release at all, and they serve
   * non-review edges (draft -> submitted) whose missing answer is the same
   * 404, so a missing id is 404 before any grant is consulted there.
   */
  grantBeforeRead?: false;
}

const ROUTES: Route[] = [
  {
    name: 'POST /grades/assessments/:id/release',
    run: (w, id, who = RELEASER) => w.workflow.releaseGrades(id, T, who),
    writes: true,
  },
  {
    name: 'POST /grades/assessments/:id/verify-exam-officer (approve)',
    run: (w, id, who = RELEASER) =>
      w.workflow.verifyAssessmentAsExamOfficer(id, true, '', who, T),
    writes: true,
  },
  {
    name: 'POST /grades/assessments/:id/verify-exam-officer (decline)',
    run: (w, id, who = RELEASER) =>
      w.workflow.verifyAssessmentAsExamOfficer(id, false, '', who, T),
    writes: false,
  },
  {
    name: 'PATCH /grades/assessments/:id/status verified -> released',
    run: (w, id, who = RELEASER) =>
      w.workflow.updateAssessmentStatus(id, T, 'released', {
        userId: who,
        roles: ['admin'],
      }),
    writes: true,
    grantBeforeRead: false,
  },
  {
    name: 'PATCH /assessments/:id/status verified -> released',
    // The generic transition reads the row tenant-scoped first (a missing
    // row is its own NotFoundException), then validates the patch here.
    run: async (w, id, who = RELEASER) => {
      const row = await w.db.assessments.findFirst({
        where: { id, tenant_id: T },
      });
      if (!row)
        throw new NotFoundException(`Assessment with ID ${id} not found`);
      return resolveAssessmentStatusPatch(w.db as never, {
        id,
        tenantId: T,
        currentStatus: row.status as string,
        status: 'released',
        caller: { userId: who, roles: ['admin'] },
        effectiveRoles: ['admin'],
      });
    },
    writes: false,
    grantBeforeRead: false,
  },
  {
    name: 'PATCH /grades/assessments/publish',
    run: (w, id, who = RELEASER) =>
      w.grading.publishByAssessments([id], T, who),
    writes: true,
  },
];

describe.each(ROUTES)(
  'Feature 01 FR-009 / FR-008 / FR-014: $name needs BP-GRADE-APPROVE-001 and BP-GRADE-PUBLISH-001 in the target school',
  (route) => {
    it('BP-GRADE-PUBLISH-001: a holder in the target school is admitted', async () => {
      const w = world({ grants: [grant(RELEASER, ORG_A)] });
      await expect(route.run(w, 'as-AV')).resolves.not.toThrow();
      expect(written(w)).toBe(route.writes);
    });

    it('BP-GRADE-PUBLISH-001: the old role label with no grant is refused before any target read, and nothing is written', async () => {
      const targets =
        route.grantBeforeRead === false ? ['as-AV'] : ['as-AV', 'as-missing'];
      // The loop always covers the existing target (proved, not assumed).
      expect(targets).toContain('as-AV');
      for (const target of targets) {
        const w = world();
        await refusedNotPermitted(route.run(w, target));
        expect(written(w)).toBe(false);
      }
    });

    it('BP-GRADE-PUBLISH-001: a sibling school, another tenant or a target with no school is the same answer as a missing target', async () => {
      const missing = await answer(
        route.run(world({ grants: [grant(RELEASER, ORG_A)] }), 'as-missing'),
      );
      for (const target of ['as-BV', 'as-NV', 'as-TV']) {
        const w = world({ grants: [grant(RELEASER, ORG_A)] });
        const seen = await answer(route.run(w, target));
        // Only the caller's own requested id may differ in the body.
        expect(seen.replaceAll(target, '<id>')).toBe(
          missing.replaceAll('as-missing', '<id>'),
        );
        expect(written(w)).toBe(false);
      }
      // A grant in the OTHER tenant reaches nothing in this one.
      const foreign = world({
        grants: [grant(RELEASER, 'org-X', { tenant_id: T2 })],
      });
      await refusedNotPermitted(route.run(foreign, 'as-AV'));
    });

    it('BP-GRADE-PUBLISH-001: an expired or revoked grant is refused', async () => {
      for (const input of [
        { grants: [grant(RELEASER, ORG_A, { effective_to: yesterday })] },
        {
          grants: [grant(RELEASER, ORG_A)],
          revoked: [`grant-${RELEASER}-${ORG_A}`],
        },
      ]) {
        const w = world(input);
        await refusedNotPermitted(route.run(w, 'as-AV'));
        expect(written(w)).toBe(false);
      }
    });

    it('BP-GRADE-PUBLISH-001: a current grant of a role that holds neither capability is refused', async () => {
      for (const role of ['teacher', 'finance_approver', 'platform_operator']) {
        const w = world({ grants: [grant(RELEASER, ORG_A, { role })] });
        await refusedNotPermitted(route.run(w, 'as-AV'));
        expect(written(w)).toBe(false);
      }
    });

    it('BP-GRADE-APPROVE-001 / BP-GRADE-PUBLISH-001: one capability alone in the school is refused (none implies another)', async () => {
      const spy = jest.spyOn(grantStore, 'schoolCapabilityGrants');
      try {
        for (const capability of [
          'BP-GRADE-APPROVE-001',
          'BP-GRADE-PUBLISH-001',
        ] as const) {
          spy.mockResolvedValue([
            { organizationId: ORG_A, role: 'school_administrator', capability },
          ]);
          const w = world();
          await refusedNotPermitted(route.run(w, 'as-AV'));
          expect(written(w)).toBe(false);
        }
      } finally {
        spy.mockRestore();
      }
    });

    it('LB-07-ACADEMIC FR-014: whoever entered a grade of the assessment may not release it; a colleague holding the grant may', async () => {
      const w = world({ grants: [grant(RELEASER, ORG_A)] });
      await refusedNotPermitted(route.run(w, 'as-ownV'));
      expect(written(w)).toBe(false);
      const other = world({
        grants: [grant(RELEASER, ORG_A), grant('colleague', ORG_A)],
      });
      await expect(
        route.run(other, 'as-ownV', 'colleague'),
      ).resolves.not.toThrow();
    });
  },
);

describe('PATCH /grades/assessments/publish batch', () => {
  it('one assessment outside the granted school refuses the whole batch with the missing answer and writes nothing', async () => {
    const w = world({ grants: [grant(RELEASER, ORG_A)] });
    const mixed = await answer(
      w.grading.publishByAssessments(['as-AV', 'as-BV'], T, RELEASER),
    );
    const gone = await answer(
      world({ grants: [grant(RELEASER, ORG_A)] }).grading.publishByAssessments(
        ['as-AV', 'as-missing'],
        T,
        RELEASER,
      ),
    );
    expect(mixed).toBe(gone);
    expect(written(w)).toBe(false);
    expect(w.db.$queryRaw).not.toHaveBeenCalled();
  });

  it('a batch wholly inside the granted school publishes every assessment', async () => {
    const w = world({ grants: [grant(RELEASER, ORG_A)] });
    await w.grading.publishByAssessments(['as-AV', 'as-AV2'], T, RELEASER);
    const stamped = w.db.grades.rows.filter((g) => g.verified_by === RELEASER);
    expect(stamped.map((g) => g.id).sort()).toEqual(['g-A1', 'g-A2']);
  });
});

describe('Impersonation never borrows the impersonated user grant (release routes)', () => {
  const impersonated = {
    user: { sub: RELEASER, tenant_id: T, actorSub: 'operator-user' },
    userRoles: ['exam_officer'],
    authorizedRoles: ['exam_officer'],
  };

  it('release and verify-exam-officer refuse before the service is reached', async () => {
    const grades = {
      releaseGrades: jest.fn(),
      verifyAssessmentAsExamOfficer: jest.fn(),
    };
    for (const call of [
      () =>
        dispatchReleaseGrades(grades as never, 'as-AV', impersonated as never),
      () =>
        dispatchVerifyAsExamOfficer(
          grades as never,
          'as-AV',
          { approved: true } as never,
          impersonated as never,
        ),
    ]) {
      await refusedNotPermitted(Promise.resolve().then(call));
    }
    expect(grades.releaseGrades).not.toHaveBeenCalled();
    expect(grades.verifyAssessmentAsExamOfficer).not.toHaveBeenCalled();
  });

  it('PATCH /grades/assessments/publish refuses before the service is reached', async () => {
    const grades = { publishByAssessments: jest.fn() };
    const controller = new GradesWorkflowController(
      grades as never,
      {} as never,
    );
    await refusedNotPermitted(
      Promise.resolve().then(() =>
        controller.publishByAssessments(
          { assessmentIds: ['as-AV'] } as never,
          impersonated as never,
        ),
      ),
    );
    expect(grades.publishByAssessments).not.toHaveBeenCalled();
  });

  it('the generic status edge into released refuses an impersonated caller even with the grant', async () => {
    const w = world({ grants: [grant(RELEASER, ORG_A)] });
    await refusedNotPermitted(
      w.workflow.updateAssessmentStatus('as-AV', T, 'released', {
        userId: RELEASER,
        roles: ['admin'],
        impersonated: true,
      }),
    );
    await refusedNotPermitted(
      resolveAssessmentStatusPatch(w.db as never, {
        id: 'as-AV',
        tenantId: T,
        currentStatus: 'verified',
        status: 'released',
        caller: { userId: RELEASER, roles: ['admin'], impersonated: true },
        effectiveRoles: ['admin'],
      }),
    );
    expect(written(w)).toBe(false);
  });

  it('a non-impersonated caller is forwarded as the principal', async () => {
    const grades = {
      releaseGrades: jest.fn(),
      verifyAssessmentAsExamOfficer: jest.fn(),
      publishByAssessments: jest.fn(),
    };
    const req = { user: { sub: RELEASER, tenant_id: T }, userRoles: [] };
    dispatchReleaseGrades(grades as never, 'as-AV', req as never);
    dispatchVerifyAsExamOfficer(
      grades as never,
      'as-AV',
      { approved: true } as never,
      req as never,
    );
    await new GradesWorkflowController(
      grades as never,
      {} as never,
    ).publishByAssessments({ assessmentIds: ['as-AV'] } as never, req as never);
    expect(grades.releaseGrades.mock.calls[0][2]).toBe(RELEASER);
    expect(grades.verifyAssessmentAsExamOfficer.mock.calls[0][3]).toBe(
      RELEASER,
    );
    expect(grades.publishByAssessments.mock.calls[0][2]).toBe(RELEASER);
  });
});

describe('Status edge classification', () => {
  it('entering released needs approve AND publish; other review edges need approve; the rest need nothing', () => {
    expect(GRADE_PUBLISH_CAPABILITIES).toEqual([
      'BP-GRADE-APPROVE-001',
      'BP-GRADE-PUBLISH-001',
    ]);
    expect(isGradeReleaseEdge('verified', 'released')).toBe(true);
    expect(isGradeReleaseEdge(null, 'released')).toBe(true);
    expect(isGradeReleaseEdge('released', 'released')).toBe(false);
    expect(gradeStatusEdgeCapabilities('verified', 'released')).toBe(
      GRADE_PUBLISH_CAPABILITIES,
    );
    expect(gradeStatusEdgeCapabilities('submitted', 'verified')).toEqual([
      'BP-GRADE-APPROVE-001',
    ]);
    expect(gradeStatusEdgeCapabilities('verified', 'draft')).toEqual([
      'BP-GRADE-APPROVE-001',
    ]);
    expect(gradeStatusEdgeCapabilities('draft', 'submitted')).toBeNull();
    expect(gradeStatusEdgeCapabilities('released', 'released')).toBeNull();
  });
});
