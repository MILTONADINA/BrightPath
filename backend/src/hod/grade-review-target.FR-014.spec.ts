import { Logger, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import * as grantStore from '../auth/role-grants/school-capability-grants.helper';
import { GradesAssessmentsWorkflowService } from '../grades/grades-assessments-workflow.service';
import { GradesOwnershipService } from '../grades/grades-ownership.service';
import { GradesWorkflowController } from '../grades/grades-workflow.controller';
import {
  dispatchRejectAssessment,
  dispatchVerifyAsHOD,
} from '../grades/grades-verification-dispatch.helper';
import { resolveAssessmentStatusPatch } from '../assessments/assessment-status-patch.helper';
import { AssessmentsController } from '../assessments/assessments.controller';
import { GradesAssessmentsController } from '../grades/assessments/assessments.controller';
import {
  GRADE_PUBLISH_CAPABILITIES,
  gradeReviewSchools,
  isGradeReviewEdge,
} from './hod-grade-verify-capability.helper';

/**
 * The legacy grade review routes, each against feature 01 Write scope ("a role
 * label or rank (`teacher`, `hod`, `exam_officer`, `principal`) grants none"),
 * feature 13 FR-002 ("`HOD` is an assignment fact, not an authority"),
 * OWNER-GRANT-001 option A ("Role names are labels: authority is per
 * catalogued operation, scope and effective dates in each grant") and feature
 * 01 FR-014 ("A grade's submitter MUST NOT approve their own grade"):
 *
 *   1. POST /grades/assessments/:id/verify-hod and /reject  (BP-GRADE-APPROVE-001)
 *   2. POST /grades/:id/publish and /grades/publish-bulk     (APPROVE + PUBLISH)
 *   3. PATCH /assessments/:id/status and /grades/assessments/:id/status into
 *      or out of `verified`                                 (BP-GRADE-APPROVE-001)
 *
 * The fake database applies every where-predicate it is given, so a dropped
 * tenant, school, window, revocation or author predicate changes the outcome.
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
const ADMIN = 'admin-user';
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

/** Assessment X-<status> in school A unless named otherwise. */
const ASSESSMENTS: Array<[string, string, string | null, string]> = [
  ['as-A', T, ORG_A, 'submitted'],
  ['as-AV', T, ORG_A, 'verified'],
  ['as-B', T, ORG_B, 'submitted'],
  ['as-BV', T, ORG_B, 'verified'],
  ['as-N', T, null, 'submitted'],
  ['as-NV', T, null, 'verified'],
  ['as-T', T2, 'org-X', 'submitted'],
  ['as-TV', T2, 'org-X', 'verified'],
  ['as-own', T, ORG_A, 'submitted'],
  ['as-ownV', T, ORG_A, 'verified'],
];

const GRADES: Array<[string, string, string | null, string, string]> = [
  ['g-A1', T, ORG_A, 'as-A', AUTHOR],
  ['g-B1', T, ORG_B, 'as-B', AUTHOR],
  ['g-N1', T, null, 'as-N', AUTHOR],
  ['g-T1', T2, 'org-X', 'as-T', AUTHOR],
  ['g-own', T, ORG_A, 'as-own', ADMIN],
  ['g-ownV', T, ORG_A, 'as-ownV', ADMIN],
];

function world(input: { grants?: Row[]; revoked?: string[] } = {}) {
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
    assessments: table(
      ASSESSMENTS.map(([id, tenant, org, status]) => ({
        id,
        tenant_id: tenant,
        status,
        subject_id: `subject-${org ?? 'none'}`,
        class_section_id: null,
        organization_id: org,
        subjects: subject(tenant, org),
      })),
    ),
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
    $transaction: jest.fn((work: (tx: unknown) => unknown) =>
      Promise.resolve(work(db)),
    ),
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  return {
    db,
    workflow: new GradesAssessmentsWorkflowService(db as never, audit as never),
    ownership: new GradesOwnershipService(db as never, audit as never),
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
    /hod|teacher|admin|principal|dept-|org-|grant-|as-|g-/i,
  );
}

/** The HTTP answer a caller sees: status code plus body. */
async function answer(work: Promise<unknown>): Promise<string> {
  const error = await outcome(work);
  expect(error).toBeInstanceOf(Error);
  const http = error as NotFoundException;
  return JSON.stringify([http.getStatus(), http.getResponse()]);
}

/**
 * One route under test. `run` acts on a target (an assessment id, or for the
 * publish route a grade id) as `who`; `written` says whether anything was
 * stamped.
 */
interface Route {
  name: string;
  /** Target in school A, the sibling school B, no school, tenant B, own. */
  targets: {
    a: string;
    b: string;
    none: string;
    foreign: string;
    own: string;
    missing: string;
  };
  run: (w: World, target: string, who?: string) => Promise<unknown>;
  written: (w: World) => boolean;
}

const assessmentWritten = (w: World) =>
  w.db.assessments.updateMany.mock.calls.length > 0;
const gradeWritten = (w: World) => w.db.grades.updateMany.mock.calls.length > 0;

const ROUTES: Route[] = [
  {
    name: 'POST /grades/assessments/:id/verify-hod (approve)',
    targets: {
      a: 'as-A',
      b: 'as-B',
      none: 'as-N',
      foreign: 'as-T',
      own: 'as-own',
      missing: 'as-missing',
    },
    run: (w, id, who = ADMIN) =>
      w.workflow.verifyAssessmentAsHOD(id, true, '', who, T),
    written: assessmentWritten,
  },
  {
    name: 'POST /grades/assessments/:id/verify-hod (return to draft)',
    targets: {
      a: 'as-A',
      b: 'as-B',
      none: 'as-N',
      foreign: 'as-T',
      own: 'as-own',
      missing: 'as-missing',
    },
    run: (w, id, who = ADMIN) =>
      w.workflow.verifyAssessmentAsHOD(id, false, '', who, T),
    written: assessmentWritten,
  },
  {
    name: 'POST /grades/assessments/:id/reject',
    targets: {
      a: 'as-AV',
      b: 'as-BV',
      none: 'as-NV',
      foreign: 'as-TV',
      own: 'as-ownV',
      missing: 'as-missing',
    },
    run: (w, id, who = ADMIN) => w.workflow.rejectAssessment(id, 'r', T, who),
    written: assessmentWritten,
  },
  {
    name: 'PATCH /grades/assessments/:id/status submitted -> verified',
    targets: {
      a: 'as-A',
      b: 'as-B',
      none: 'as-N',
      foreign: 'as-T',
      own: 'as-own',
      missing: 'as-missing',
    },
    run: (w, id, who = ADMIN) =>
      w.workflow.updateAssessmentStatus(id, T, 'verified', {
        userId: who,
        roles: ['admin'],
      }),
    written: assessmentWritten,
  },
  {
    name: 'PATCH /grades/assessments/:id/status verified -> draft',
    targets: {
      a: 'as-AV',
      b: 'as-BV',
      none: 'as-NV',
      foreign: 'as-TV',
      own: 'as-ownV',
      missing: 'as-missing',
    },
    run: (w, id, who = ADMIN) =>
      w.workflow.updateAssessmentStatus(id, T, 'draft', {
        userId: who,
        roles: ['admin'],
      }),
    written: assessmentWritten,
  },
  {
    name: 'PATCH /assessments/:id/status submitted -> verified',
    targets: {
      a: 'as-A',
      b: 'as-B',
      none: 'as-N',
      foreign: 'as-T',
      own: 'as-own',
      missing: 'as-missing',
    },
    // The generic transition reads the row tenant-scoped first (a missing
    // row is its own NotFoundException), then validates the patch here.
    run: async (w, id, who = ADMIN) => {
      const row = await w.db.assessments.findFirst({
        where: { id, tenant_id: T },
      });
      if (!row)
        throw new NotFoundException(`Assessment with ID ${id} not found`);
      return resolveAssessmentStatusPatch(w.db as never, {
        id,
        tenantId: T,
        currentStatus: row.status as string,
        status: 'verified',
        caller: { userId: who, roles: ['admin'] },
        effectiveRoles: ['admin'],
      });
    },
    written: () => false,
  },
  {
    name: 'POST /grades/:id/publish and /grades/publish-bulk',
    targets: {
      a: 'g-A1',
      b: 'g-B1',
      none: 'g-N1',
      foreign: 'g-T1',
      own: 'g-own',
      missing: 'g-missing',
    },
    run: (w, id, who = ADMIN) => w.ownership.assertCanPublish([id], T, who),
    written: gradeWritten,
  },
];

describe.each(ROUTES)(
  'Feature 01 Write scope / FR-014, feature 13 FR-002: $name needs the grade review capability in the target school',
  (route) => {
    it('BP-GRADE-APPROVE-001: the capability in the target school admits the transition', async () => {
      const w = world({ grants: [grant(ADMIN, ORG_A)] });
      await expect(route.run(w, route.targets.a)).resolves.not.toThrow();
    });

    it('BP-GRADE-APPROVE-001: role labels alone (no grant) are refused and nothing is written', async () => {
      const w = world();
      await refusedNotPermitted(route.run(w, route.targets.a));
      expect(route.written(w)).toBe(false);
    });

    it('BP-GRADE-APPROVE-001: a grant in a sibling school, another tenant, or for a target with no school is the same answer as a missing target', async () => {
      const missing = await answer(
        route.run(
          world({ grants: [grant(ADMIN, ORG_A)] }),
          route.targets.missing,
        ),
      );
      for (const target of [
        route.targets.b,
        route.targets.none,
        route.targets.foreign,
      ]) {
        const w = world({ grants: [grant(ADMIN, ORG_A)] });
        const seen = await answer(route.run(w, target));
        // Only the caller's own requested id may differ in the body.
        expect(seen.replaceAll(target, '<id>')).toBe(
          missing.replaceAll(route.targets.missing, '<id>'),
        );
        expect(route.written(w)).toBe(false);
      }
      // A grant in the OTHER tenant reaches nothing in this one.
      const foreignGrant = world({
        grants: [grant(ADMIN, 'org-X', { tenant_id: T2 })],
      });
      await refusedNotPermitted(route.run(foreignGrant, route.targets.a));
    });

    it('BP-GRADE-APPROVE-001: an expired or revoked grant is refused', async () => {
      for (const input of [
        { grants: [grant(ADMIN, ORG_A, { effective_to: yesterday })] },
        { grants: [grant(ADMIN, ORG_A)], revoked: [`grant-${ADMIN}-${ORG_A}`] },
      ]) {
        const w = world(input);
        await refusedNotPermitted(route.run(w, route.targets.a));
        expect(route.written(w)).toBe(false);
      }
    });

    it('BP-GRADE-APPROVE-001: a current grant of a role that does not hold the capability is refused', async () => {
      for (const role of ['teacher', 'finance_approver', 'platform_operator']) {
        const w = world({ grants: [grant(ADMIN, ORG_A, { role })] });
        await refusedNotPermitted(route.run(w, route.targets.a));
        expect(route.written(w)).toBe(false);
      }
    });

    it('LB-07-ACADEMIC FR-014: the person who entered a grade may not approve it, whatever they hold', async () => {
      const w = world({ grants: [grant(ADMIN, ORG_A)] });
      await refusedNotPermitted(route.run(w, route.targets.own));
      expect(route.written(w)).toBe(false);
      // ...while a colleague holding the same grant may.
      const other = world({
        grants: [grant(ADMIN, ORG_A), grant('colleague', ORG_A)],
      });
      await expect(
        route.run(other, route.targets.own, 'colleague'),
      ).resolves.not.toThrow();
    });
  },
);

describe('Impersonation never borrows the impersonated user grant', () => {
  const impersonated = {
    user: { sub: ADMIN, tenant_id: T, actorSub: 'operator-user' },
    userRoles: ['admin'],
    authorizedRoles: ['admin'],
  };

  it('verify-hod and reject refuse before the service is reached', () => {
    const grades = {
      verifyAssessmentAsHOD: jest.fn(),
      rejectAssessment: jest.fn(),
    };
    for (const call of [
      () =>
        dispatchVerifyAsHOD(
          grades as never,
          'as-A',
          { approved: true } as never,
          impersonated as never,
        ),
      () =>
        dispatchRejectAssessment(
          grades as never,
          'as-AV',
          { reason: 'r' } as never,
          impersonated as never,
        ),
    ]) {
      expect(call).toThrow(DomainException);
    }
    expect(grades.verifyAssessmentAsHOD).not.toHaveBeenCalled();
    expect(grades.rejectAssessment).not.toHaveBeenCalled();
  });

  it('a generic status review edge refuses an impersonated caller even with the grant', async () => {
    const w = world({ grants: [grant(ADMIN, ORG_A)] });
    await refusedNotPermitted(
      w.workflow.updateAssessmentStatus('as-A', T, 'verified', {
        userId: ADMIN,
        roles: ['admin'],
        impersonated: true,
      }),
    );
    await refusedNotPermitted(
      resolveAssessmentStatusPatch(w.db as never, {
        id: 'as-A',
        tenantId: T,
        currentStatus: 'submitted',
        status: 'verified',
        caller: { userId: ADMIN, roles: ['admin'], impersonated: true },
        effectiveRoles: ['admin'],
      }),
    );
    expect(w.db.assessments.updateMany).not.toHaveBeenCalled();
  });

  it('publish refuses an impersonated request before any ownership or write', async () => {
    const ownership = {
      assertCanPublish: jest.fn(),
      assertCanMutate: jest.fn(),
      assertCanMutateMany: jest.fn(),
    };
    const grades = { publish: jest.fn(), publishBulk: jest.fn() };
    const controller = new GradesWorkflowController(
      grades as never,
      ownership as never,
    );
    await refusedNotPermitted(
      controller.publish('g-A1', impersonated as never),
    );
    await refusedNotPermitted(
      controller.publishBulk({ ids: ['g-A1'] } as never, impersonated as never),
    );
    expect(ownership.assertCanPublish).not.toHaveBeenCalled();
    expect(grades.publish).not.toHaveBeenCalled();
    expect(grades.publishBulk).not.toHaveBeenCalled();
  });
});

describe('Lookup order and wiring', () => {
  it('publish decides the capability before the legacy ownership check (no existence oracle)', async () => {
    const order: string[] = [];
    const ownership = {
      assertCanPublish: jest.fn(() => {
        order.push('capability');
        return Promise.resolve([]);
      }),
      assertCanMutate: jest.fn(() => {
        order.push('ownership');
        return Promise.resolve();
      }),
      assertCanMutateMany: jest.fn(() => {
        order.push('ownership');
        return Promise.resolve();
      }),
    };
    const grades = { publish: jest.fn(), publishBulk: jest.fn() };
    const controller = new GradesWorkflowController(
      grades as never,
      ownership as never,
    );
    const req = {
      user: { sub: ADMIN, tenant_id: T },
      userRoles: ['admin'],
    };
    await controller.publish('g-A1', req as never);
    await controller.publishBulk({ ids: ['g-A1'] } as never, req as never);
    expect(order).toEqual([
      'capability',
      'ownership',
      'capability',
      'ownership',
    ]);
    expect(ownership.assertCanPublish).toHaveBeenCalledWith(['g-A1'], T, ADMIN);
  });

  it('publish needs BOTH BP-GRADE-APPROVE-001 and BP-GRADE-PUBLISH-001 in the same school', async () => {
    expect(GRADE_PUBLISH_CAPABILITIES).toEqual([
      'BP-GRADE-APPROVE-001',
      'BP-GRADE-PUBLISH-001',
    ]);
    const spy = jest.spyOn(grantStore, 'schoolCapabilityGrants');
    try {
      spy.mockResolvedValue([
        {
          organizationId: ORG_A,
          role: 'school_administrator',
          capability: 'BP-GRADE-APPROVE-001',
        },
        {
          organizationId: ORG_B,
          role: 'school_administrator',
          capability: 'BP-GRADE-PUBLISH-001',
        },
      ]);
      await expect(
        gradeReviewSchools({} as never, T, ADMIN, GRADE_PUBLISH_CAPABILITIES),
      ).resolves.toEqual([]);
      spy.mockResolvedValue([
        {
          organizationId: ORG_A,
          role: 'school_administrator',
          capability: 'BP-GRADE-APPROVE-001',
        },
        {
          organizationId: ORG_A,
          role: 'school_administrator',
          capability: 'BP-GRADE-PUBLISH-001',
        },
      ]);
      await expect(
        gradeReviewSchools({} as never, T, ADMIN, GRADE_PUBLISH_CAPABILITIES),
      ).resolves.toEqual([ORG_A]);
      // The publish route asks for both: approval alone in the school refuses.
      spy.mockResolvedValue([
        {
          organizationId: ORG_A,
          role: 'school_administrator',
          capability: 'BP-GRADE-APPROVE-001',
        },
      ]);
      await refusedNotPermitted(
        world().ownership.assertCanPublish(['g-A1'], T, ADMIN),
      );
    } finally {
      spy.mockRestore();
    }
  });

  it('the generic status routes pass the impersonation fact to the review edge', async () => {
    const impersonatedReq = {
      user: { sub: ADMIN, tenant_id: T, actorSub: 'operator-user' },
      userRoles: ['admin'],
      authorizedRoles: ['admin'],
    };
    const grades = { updateAssessmentStatus: jest.fn() };
    const assessments = { updateStatus: jest.fn(), update: jest.fn() };
    await new GradesAssessmentsController(grades as never).updateStatus(
      'as-A',
      { status: 'verified' } as never,
      impersonatedReq as never,
    );
    const plain = new AssessmentsController(assessments as never);
    await plain.updateStatus(
      'as-A',
      { status: 'verified' } as never,
      impersonatedReq as never,
    );
    await plain.update(
      'as-A',
      { status: 'verified' } as never,
      impersonatedReq as never,
    );
    for (const call of [
      grades.updateAssessmentStatus.mock.calls[0],
      assessments.updateStatus.mock.calls[0],
      assessments.update.mock.calls[0],
    ]) {
      expect(call[3]).toEqual(expect.objectContaining({ impersonated: true }));
    }
  });

  it('a generic status edge that is not a review decision never consults the grant store', async () => {
    expect(isGradeReviewEdge('draft', 'submitted')).toBe(false);
    expect(isGradeReviewEdge('verified', 'released')).toBe(false);
    expect(isGradeReviewEdge('verified', 'verified')).toBe(false);
    expect(isGradeReviewEdge(null, 'verified')).toBe(true);
    expect(isGradeReviewEdge('verified', 'draft')).toBe(true);
    expect(isGradeReviewEdge('verified', 'published')).toBe(true);
    const w = world();
    await resolveAssessmentStatusPatch(w.db as never, {
      id: 'as-A',
      tenantId: T,
      currentStatus: 'draft',
      status: 'submitted',
      caller: { userId: ADMIN, roles: ['teacher'] },
      effectiveRoles: ['teacher'],
    });
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('every refusal is logged by reason with no protected identifier', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    try {
      const [verify] = ROUTES;
      await outcome(verify.run(world(), 'as-A'));
      await outcome(
        verify.run(world({ grants: [grant(ADMIN, ORG_A)] }), 'as-B'),
      );
      await outcome(
        verify.run(world({ grants: [grant(ADMIN, ORG_A)] }), 'as-own'),
      );
      const lines = warn.mock.calls.map((call) => String(call[0]));
      expect(lines).toEqual(
        expect.arrayContaining([
          'hod_grade_verify_denied_total{reason=no_grant}',
          'hod_grade_verify_denied_total{reason=uncovered_department}',
          'hod_grade_verify_denied_total{reason=self_review}',
        ]),
      );
      expect(lines.join('\n')).not.toMatch(
        /tenant-|admin-user|teacher-of-record|dept-|org-|grant-|as-|g-/,
      );
    } finally {
      warn.mockRestore();
    }
  });
});
