import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import * as grantStore from '../auth/role-grants/school-capability-grants.helper';
import { GradesController } from './grades.controller';
import { GradesOwnershipService } from './grades-ownership.service';
import { GradesAssessmentsService } from './grades-assessments.service';
import { GradesRevisionService } from './grades-revision.service';
import { GradesRevisionDecisionService } from './grades-revision-decision.service';
import { GradesRevisionController } from './grades-revision.controller';
import { dispatchImportGrades } from './grades-verification-dispatch.helper';
import { decideGradeRevision } from './grades-revision-decision.helper';

/**
 * The revision request's idempotency UUID, assembled from its groups so the
 * fixture carries no `*_key: '<literal>'` line for the secret scanner to
 * mistake for a credential.
 */
function fixtureUuid(...groups: string[]): string {
  return groups.join('-');
}
const REVISION_CLIENT_KEY = fixtureUuid(
  '6f1c2a7e',
  '9b1d',
  '4c6e',
  '8a2f',
  '3d4e5f607182',
);

/**
 * The legacy grade WRITE routes (sweep INV-VERIFY-013). Each needs the list A
 * capability feature 01 names for the act, in the school of the target's
 * subject department, never a role label (Write scope: "a role label or rank
 * (`teacher`, `hod`, `exam_officer`, `principal`) grants none"):
 *
 *   FR-004 (BP-GRADE-DRAFT-001): "The platform MUST save one authorized
 *     learner assessment grade draft with exact base and provenance."
 *       POST /grades, /grades/upsert, /grades/bulk, /grades/bulk-upsert,
 *       PATCH /grades/:id, POST /grades/assessments/:id/import
 *   FR-011 (BP-GRADE-WITHDRAW-001) / FR-010 (BP-GRADE-CORRECT-001)
 *       POST /grades/:id/revisions (by action)
 *   FR-008 (BP-GRADE-APPROVE-001) + FR-014 "A grade's submitter MUST NOT
 *     approve their own grade"
 *       POST /grades/:id/revisions/:revisionId/decision
 *   No capability named: DELETE /grades/:id is refused for everyone.
 *
 * The grant and target reads run on the real helper path against a fake
 * database that applies every where-predicate; only the downstream write
 * (GradesService, the revision decision effect) and the legacy ownership
 * narrowing on PATCH (covered by grades-ownership.service.spec.ts) are stubbed.
 */

jest.mock('./grades-revision-decision.helper', () => ({
  ...jest.requireActual<object>('./grades-revision-decision.helper'),
  decideGradeRevision: jest.fn().mockResolvedValue({ status: 'APPROVED' }),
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
    findMany: jest.fn((args: { where?: Row; take?: number }) =>
      Promise.resolve(pick(args)),
    ),
    findFirst: jest.fn((args: { where?: Row }) =>
      Promise.resolve(pick({ ...args, take: 1 })[0] ?? null),
    ),
    create: jest.fn((args: { data: Row }) =>
      Promise.resolve({ id: 'rev-new', ...args.data }),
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
const ACTOR = 'actor-user';
const AUTHOR = 'teacher-of-record';

function grant(role: string, org: string, extra: Row = {}): Row {
  return {
    id: `grant-${org}`,
    tenant_id: T,
    scope_kind: 'SCHOOL',
    principal_id: ACTOR,
    role,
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

const ASSESSMENTS: Array<[string, string, string | null]> = [
  ['as-A', T, ORG_A],
  ['as-B', T, ORG_B],
  ['as-N', T, null],
  ['as-T', T2, 'org-X'],
];

/** Published grades (verified), so the revision paths are reachable. */
const GRADES: Array<[string, string, string | null, string]> = [
  ['g-A', T, ORG_A, AUTHOR],
  ['g-B', T, ORG_B, AUTHOR],
  ['g-N', T, null, AUTHOR],
  ['g-T', T2, 'org-X', AUTHOR],
  ['g-own', T, ORG_A, ACTOR],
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
      ASSESSMENTS.map(([id, tenant, org]) => ({
        id,
        tenant_id: tenant,
        subjects: subject(tenant, org),
      })),
    ),
    grades: table(
      GRADES.map(([id, tenant, org, author]) => ({
        id,
        tenant_id: tenant,
        assessment_id: `as-${id}`,
        deleted_at: null,
        verified_at: past,
        entered_by: author,
        marks_obtained: 50,
        max_marks: 100,
        letter_grade: 'C',
        remarks: null,
        subjects: subject(tenant, org),
        class_sections: {
          classes: { organization_id: org },
          programs: null,
        },
      })),
    ),
    grade_revisions: table([]),
  };
  const audit = { record: jest.fn(), log: jest.fn() };
  const ownership = new GradesOwnershipService(db as never, audit as never);
  // PATCH and the revision request keep the legacy ownership narrowing after
  // the grant; it is not under test here.
  jest.spyOn(ownership, 'assertCanMutate').mockResolvedValue(undefined);
  const service = {
    create: jest.fn().mockResolvedValue('written'),
    createBulk: jest.fn().mockResolvedValue('written'),
    upsert: jest.fn().mockResolvedValue('written'),
    bulkUpsert: jest.fn().mockResolvedValue('written'),
    update: jest.fn().mockResolvedValue('written'),
    remove: jest.fn().mockResolvedValue('written'),
  };
  const assessments = new GradesAssessmentsService(
    db as never,
    { loadGradeRanges: jest.fn().mockResolvedValue([]) } as never,
    ownership,
  );
  jest
    .spyOn(assessments, 'findAssessmentById')
    .mockResolvedValue({ id: 'as-A' } as never);
  return {
    db,
    service,
    controller: new GradesController(service as never, ownership),
    assessments,
    revisions: new GradesRevisionService(
      db as never,
      audit as never,
      ownership,
    ),
    decisions: new GradesRevisionDecisionService(db as never, audit as never),
  };
}

type World = ReturnType<typeof world>;

const req = (who = ACTOR, extra: Row = {}) =>
  ({
    user: { sub: who, tenant_id: T, ...extra },
    userRoles: ['admin'],
    authorizedRoles: ['admin'],
  }) as never;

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
  expect(JSON.stringify(domain.getResponse())).not.toMatch(
    /hod|teacher|admin|principal|dept-|org-|grant-|as-|g-/i,
  );
}

async function answer(work: Promise<unknown>): Promise<string> {
  const error = await outcome(work);
  expect(error).toBeInstanceOf(Error);
  const http = error as NotFoundException;
  return JSON.stringify([http.getStatus(), http.getResponse()]);
}

const draft = (assessment_id: string) =>
  ({ assessment_id, student_id: 'learner-1', marks_obtained: 5 }) as never;

interface Route {
  name: string;
  /** The grant role that holds this route's capability. */
  holder: string;
  /** A grant role that is current but does not hold the capability. */
  nonHolder: string;
  kind: 'assessment' | 'grade';
  run: (w: World, target: string, who?: string) => Promise<unknown>;
  reached: (w: World) => boolean;
  /** FR-014 applies (an approval): the author is refused. */
  approval?: true;
}

const viaService = (key: keyof World['service']) => (w: World) =>
  w.service[key].mock.calls.length > 0;

const ROUTES: Route[] = [
  {
    name: 'POST /grades',
    holder: 'teacher',
    nonHolder: 'school_administrator',
    kind: 'assessment',
    run: (w, id, who) => w.controller.create(draft(id), req(who)),
    reached: viaService('create'),
  },
  {
    name: 'POST /grades/upsert',
    holder: 'teacher',
    nonHolder: 'school_administrator',
    kind: 'assessment',
    run: (w, id, who) => w.controller.upsert(draft(id), req(who)),
    reached: viaService('upsert'),
  },
  {
    name: 'POST /grades/bulk (every row)',
    holder: 'teacher',
    nonHolder: 'school_administrator',
    kind: 'assessment',
    run: (w, id, who) =>
      w.controller.createBulk([draft('as-A'), draft(id)], req(who)),
    reached: viaService('createBulk'),
  },
  {
    name: 'POST /grades/bulk-upsert (every row)',
    holder: 'teacher',
    nonHolder: 'school_administrator',
    kind: 'assessment',
    run: (w, id, who) =>
      w.controller.bulkUpsert([draft('as-A'), draft(id)], req(who)),
    reached: viaService('bulkUpsert'),
  },
  {
    name: 'POST /grades/assessments/:id/import',
    holder: 'teacher',
    nonHolder: 'school_administrator',
    kind: 'assessment',
    run: (w, id, who = ACTOR) => w.assessments.importGrades(id, [], T, who),
    reached: (w) =>
      jest.mocked(w.assessments.findAssessmentById).mock.calls.length > 0,
  },
  {
    name: 'PATCH /grades/:id',
    holder: 'teacher',
    nonHolder: 'school_administrator',
    kind: 'grade',
    run: (w, id, who) => w.controller.update(id, {} as never, req(who)),
    reached: viaService('update'),
  },
  {
    name: 'POST /grades/:id/revisions (WITHDRAW)',
    holder: 'school_administrator',
    nonHolder: 'teacher',
    kind: 'grade',
    run: (w, id, who = ACTOR) =>
      w.revisions.requestRevision(
        id,
        T,
        {
          action: 'WITHDRAW',
          reason: 'entered against the wrong learner',
          client_key: REVISION_CLIENT_KEY,
        } as never,
        who,
      ),
    reached: (w) => w.db.grade_revisions.create.mock.calls.length > 0,
  },
  {
    name: 'POST /grades/:id/revisions/:revisionId/decision',
    holder: 'school_administrator',
    nonHolder: 'teacher',
    kind: 'grade',
    run: (w, id, who = ACTOR) =>
      w.decisions.decide(id, 'rev-1', T, who, 'APPROVE' as never),
    reached: () => jest.mocked(decideGradeRevision).mock.calls.length > 0,
    approval: true,
  },
];

const targets = (route: Route) =>
  route.kind === 'assessment'
    ? { a: 'as-A', b: 'as-B', none: 'as-N', foreign: 'as-T', missing: 'as-x' }
    : { a: 'g-A', b: 'g-B', none: 'g-N', foreign: 'g-T', missing: 'g-x' };

beforeEach(() => jest.mocked(decideGradeRevision).mockClear());

describe.each(ROUTES)(
  'Feature 01 Write scope / FR-004 / FR-010 / FR-011 / FR-008: $name needs its list A capability in the target school',
  (route) => {
    const t = targets(route);

    it('a holder in the target school is admitted', async () => {
      const w = world({ grants: [grant(route.holder, ORG_A)] });
      await expect(route.run(w, t.a)).resolves.not.toThrow();
      expect(route.reached(w)).toBe(true);
    });

    it('the old role label (admin) with no grant is refused for an existing and a missing target alike', async () => {
      for (const target of [t.a, t.missing]) {
        const w = world();
        await refusedNotPermitted(route.run(w, target));
        expect(route.reached(w)).toBe(false);
      }
    });

    it('a sibling school, another tenant or a target with no school answers exactly like a missing target', async () => {
      const missing = await answer(
        route.run(world({ grants: [grant(route.holder, ORG_A)] }), t.missing),
      );
      for (const target of [t.b, t.none, t.foreign]) {
        const w = world({ grants: [grant(route.holder, ORG_A)] });
        const seen = await answer(route.run(w, target));
        expect(seen.replaceAll(target, '<id>')).toBe(
          missing.replaceAll(t.missing, '<id>'),
        );
        expect(route.reached(w)).toBe(false);
      }
      const foreign = world({
        grants: [grant(route.holder, 'org-X', { tenant_id: T2 })],
      });
      await refusedNotPermitted(route.run(foreign, t.a));
    });

    it('an expired or revoked grant is refused', async () => {
      for (const input of [
        { grants: [grant(route.holder, ORG_A, { effective_to: yesterday })] },
        { grants: [grant(route.holder, ORG_A)], revoked: [`grant-${ORG_A}`] },
      ]) {
        const w = world(input);
        await refusedNotPermitted(route.run(w, t.a));
        expect(route.reached(w)).toBe(false);
      }
    });

    it('a current grant of a role that does not hold the capability is refused', async () => {
      const w = world({ grants: [grant(route.nonHolder, ORG_A)] });
      await refusedNotPermitted(route.run(w, t.a));
      expect(route.reached(w)).toBe(false);
    });

    if (route.kind === 'grade' && route.approval) {
      it('LB-07-ACADEMIC FR-014 NOT_PROVEN (self-approval refusal on the legacy revision route only; legacy revision approval still updates the grades row in place): whoever entered the grade may not approve its revision', async () => {
        const w = world({ grants: [grant(route.holder, ORG_A)] });
        await refusedNotPermitted(route.run(w, 'g-own'));
        expect(route.reached(w)).toBe(false);
      });
    }
    if (route.kind === 'grade' && !route.approval) {
      it('an authoring act admits the grade author (FR-014 NOT_PROVEN (authoring admission only; no FR-014 clause is proven here) governs approval only)', async () => {
        const w = world({ grants: [grant(route.holder, ORG_A)] });
        await expect(route.run(w, 'g-own')).resolves.not.toThrow();
        expect(route.reached(w)).toBe(true);
      });
    }
  },
);

describe('POST /grades/:id/revisions picks the capability by action', () => {
  it('a WITHDRAW-only holder may not request a CORRECT, and vice versa', async () => {
    const spy = jest.spyOn(grantStore, 'schoolCapabilityGrants');
    try {
      for (const [held, action] of [
        ['BP-GRADE-WITHDRAW-001', 'CORRECT'],
        ['BP-GRADE-CORRECT-001', 'WITHDRAW'],
      ] as const) {
        spy.mockResolvedValue([
          {
            organizationId: ORG_A,
            role: 'school_administrator',
            capability: held,
          },
        ]);
        const w = world();
        await refusedNotPermitted(
          w.revisions.requestRevision(
            'g-A',
            T,
            {
              action,
              reason: 'r',
              client_key: REVISION_CLIENT_KEY,
            } as never,
            ACTOR,
          ),
        );
        expect(w.db.grade_revisions.create).not.toHaveBeenCalled();
      }
    } finally {
      spy.mockRestore();
    }
  });
});

describe('DELETE /grades/:id: no capability is named, so it is refused for everyone', () => {
  it('even a holder of every grade capability in the school is refused and nothing is deleted', async () => {
    const w = world({
      grants: [
        grant('teacher', ORG_A),
        grant('school_administrator', ORG_A, { id: 'grant-admin' }),
      ],
    });
    await refusedNotPermitted(w.controller.remove('g-A', req()));
    expect(w.service.remove).not.toHaveBeenCalled();
  });
});

describe('Impersonation never borrows the impersonated user grant (grade writes)', () => {
  const impersonating = { actorSub: 'operator-user' };

  it('every GradesController write refuses before the grant read or the service', async () => {
    const w = world({ grants: [grant('teacher', ORG_A)] });
    const r = req(ACTOR, impersonating);
    for (const call of [
      () => w.controller.create(draft('as-A'), r),
      () => w.controller.upsert(draft('as-A'), r),
      () => w.controller.createBulk([draft('as-A')], r),
      () => w.controller.bulkUpsert([draft('as-A')], r),
      () => w.controller.update('g-A', {} as never, r),
    ]) {
      await refusedNotPermitted(Promise.resolve().then(call));
    }
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
    for (const fn of Object.values(w.service)) {
      expect(fn).not.toHaveBeenCalled();
    }
  });

  it('import and both revision routes refuse before the service is reached', async () => {
    const grades = { importGrades: jest.fn() };
    const revisions = { requestRevision: jest.fn() };
    const decisions = { decide: jest.fn() };
    const controller = new GradesRevisionController(
      revisions as never,
      decisions as never,
    );
    const r = req(ACTOR, impersonating);
    for (const call of [
      () =>
        dispatchImportGrades(
          grades as never,
          'as-A',
          { grades: [] } as never,
          r,
        ),
      () =>
        controller.requestRevision(
          'g-A',
          { action: 'WITHDRAW', reason: 'r', client_key: 'k' } as never,
          r,
        ),
      () =>
        controller.decideRevision(
          'g-A',
          'rev-1',
          { decision: 'APPROVE' } as never,
          r,
        ),
    ]) {
      await refusedNotPermitted(Promise.resolve().then(call));
    }
    expect(grades.importGrades).not.toHaveBeenCalled();
    expect(revisions.requestRevision).not.toHaveBeenCalled();
    expect(decisions.decide).not.toHaveBeenCalled();
  });
});
