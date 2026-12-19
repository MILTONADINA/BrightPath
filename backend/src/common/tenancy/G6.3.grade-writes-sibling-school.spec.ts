import { GradeSubmissionService } from '../../academic-publication/grade-submission.service';
import { GradeReviewService } from '../../academic-publication/grade-review.service';
import { GradePublicationService } from '../../academic-publication/grade-publication.service';
import { GradeCorrectionService } from '../../academic-publication/grade-correction.service';
import { loadScopedVersion } from '../../academic-publication/grade-version-store.helper';
import type { AcademicActor } from '../../academic-publication/academic-publication-actor.helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../capabilities/academic-publication.capabilities';
import { ErrorCode } from '../errors/error-codes';
import {
  A1,
  A2,
  B1,
  TENANT_A,
  TENANT_B,
  USER_A1,
  fakePrisma,
  type Row,
} from './g6-3-fake-prisma.spec-helper';

/**
 * PREFLIGHT G6.3, grade-write slice (INV-TENANCY-001/002/013): the remaining
 * academic-publication grade WRITES after the draft upsert covered in
 * G6.3.two-tenant-sibling-school.spec.ts. Submit, moderate, decide, publish,
 * correct and withdraw each resolve their target through the real service
 * code; the shared fake applies the exact Prisma `where` to seeded tenant-A
 * school A1, sibling school A2 and tenant-B rows (Prisma bypasses RLS), so a
 * dropped tenant_id or school predicate would return the other scope's row.
 */

const WRITE_OPS = ['create', 'update', 'updateMany', 'raw'];

const signedPolicy = (tenant: string, org: string, moderation: boolean) => ({
  id: `policy-${org}`,
  tenant_id: tenant,
  organization_id: org,
  signed_at: new Date('2026-12-01T00:00:00Z'),
  superseded_at: null,
  version: 1,
  moderation_required: moderation,
  appeal_enabled: false,
  appeal_window_days: 0,
  appeal_evidence_minimum: 0,
});

const gradeVersion = (
  id: string,
  tenant: string,
  org: string,
  state: string,
) => ({
  id,
  tenant_id: tenant,
  organization_id: org,
  assessment_id: `assessment-${org}`,
  learner_id: `learner-${org}`,
  version: 1,
  state,
  max_value: '100',
});

const definition = (id: string, tenant: string, org: string) => ({
  id,
  tenant_id: tenant,
  organization_id: org,
  cohort_id: `cohort-${id}`,
  subject_id: `subject-${id}`,
});

/** Every sibling/tenant-B version is in the state each operation accepts. */
function tables(state: string, moderation = false): Record<string, Row[]> {
  return {
    academic_publication_policies: [
      signedPolicy(TENANT_A, A1, moderation),
      signedPolicy(TENANT_A, A2, moderation),
      signedPolicy(TENANT_B, B1, moderation),
    ],
    grade_versions: [
      gradeVersion('gv-a1', TENANT_A, A1, state),
      gradeVersion('gv-a2', TENANT_A, A2, state),
      gradeVersion('gv-b1', TENANT_B, B1, state),
    ],
    assessment_definitions: [
      definition('ad-a1', TENANT_A, A1),
      definition('ad-a2', TENANT_A, A2),
      definition('ad-b1', TENANT_B, B1),
    ],
    assessment_definition_versions: [A1, A2, B1].map((org, i) => ({
      definition_id: ['ad-a1', 'ad-a2', 'ad-b1'][i],
      tenant_id: org === B1 ? TENANT_B : TENANT_A,
      organization_id: org,
      max_score: '100',
      version: 1,
    })),
  };
}

const actor = (operation: string): AcademicActor => ({
  actorId: USER_A1,
  tenantId: TENANT_A,
  organizationId: A1,
  roles: ['school_admin'],
  operation,
});

type Call = (prisma: never, versionId: string) => Promise<unknown>;

/** One row per remaining grade write that targets an existing version. */
const VERSION_WRITES: Array<{
  name: string;
  state: string;
  moderation: boolean;
  call: Call;
}> = [
  {
    name: 'moderate (POST /academic-publication/grades/:versionId/moderation)',
    state: 'SUBMITTED',
    moderation: true,
    call: (p, id) =>
      new GradeReviewService(p).moderate(actor(OPS.GRADE_MODERATE), id, {
        intent_id: 'intent-moderate',
        outcome: 'CONFIRMED',
        conflict_declared: false,
      } as never),
  },
  {
    name: 'decide (POST /academic-publication/grades/:versionId/decision)',
    state: 'SUBMITTED',
    moderation: false,
    call: (p, id) =>
      new GradeReviewService(p).decide(actor(OPS.GRADE_DECIDE), id, {
        intent_id: 'intent-decide',
        decision: 'APPROVE',
        reason: 'checked',
        conflict_declared: false,
      } as never),
  },
  {
    name: 'publish (POST /academic-publication/grades/:versionId/publication)',
    state: 'APPROVED',
    moderation: false,
    call: (p, id) =>
      new GradePublicationService(p).publish(actor(OPS.GRADE_PUBLISH), id, {
        intent_id: 'intent-publish',
        audience: 'STAFF',
      } as never),
  },
  {
    name: 'correct (POST /academic-publication/grades/:versionId/corrections)',
    state: 'PUBLISHED',
    moderation: false,
    call: (p, id) =>
      new GradeCorrectionService(p).correct(actor(OPS.GRADE_CORRECT), id, {
        intent_id: 'intent-correct',
        value: '40',
        reason: 'marking error',
      } as never),
  },
  {
    name: 'withdraw (POST /academic-publication/grades/:versionId/withdrawal)',
    state: 'PUBLISHED',
    moderation: false,
    call: (p, id) =>
      new GradePublicationService(p).withdraw(actor(OPS.GRADE_WITHDRAW), id, {
        intent_id: 'intent-withdraw',
        reason: 'entered against the wrong learner',
        notice: 'withdrawn',
      } as never),
  },
];

describe('G6.3 grade writes: two tenants and two sibling schools (INV-TENANCY-001/002/013)', () => {
  it('G6.3 grade writes (control): the A1 actor resolves its own A1 version and no sibling or tenant-B version', async () => {
    const f = fakePrisma(tables('PUBLISHED'));
    await expect(
      loadScopedVersion(f.prisma, actor(OPS.GRADE_CORRECT), 'gv-a1'),
    ).resolves.toMatchObject({ id: 'gv-a1', organization_id: A1 });
  });

  describe.each(VERSION_WRITES)('$name', ({ state, moderation, call }) => {
    it('a sibling-school A2 or tenant-B version id answers GRADE version not-found before any write', async () => {
      for (const id of ['gv-a2', 'gv-b1']) {
        const f = fakePrisma(tables(state, moderation));
        await expect(call(f.prisma, id)).rejects.toMatchObject({
          code: ErrorCode.GRADE_VERSION_NOT_FOUND,
        });
        expect(f.seen.filter((s) => WRITE_OPS.includes(s.op))).toEqual([]);
        expect(f.seen.map((s) => s.table)).not.toContain('academic_intents');
      }
    });

    it('every grade_versions and policy read carries the actor tenant_id and leaf-school predicate', async () => {
      const f = fakePrisma(tables(state, moderation));
      await call(f.prisma, 'gv-b1').catch(() => undefined);
      const scoped = f.seen.filter((s) =>
        ['grade_versions', 'academic_publication_policies'].includes(s.table),
      );
      expect(scoped.map((s) => s.table)).toEqual([
        'academic_publication_policies',
        'grade_versions',
      ]);
      for (const s of scoped)
        expect(s.where).toMatchObject({
          tenant_id: TENANT_A,
          organization_id: A1,
        });
    });
  });

  describe('submit (POST /academic-publication/grades/submissions)', () => {
    const submit = (prisma: never, assessmentId: string) =>
      new GradeSubmissionService(prisma).submit(actor(OPS.GRADE_SUBMIT), {
        intent_id: 'intent-submit',
        assessment_id: assessmentId,
        base_versions: [],
      } as never);

    it('a sibling-school A2 or tenant-B assessment id answers GRADE assessment not-found before any write', async () => {
      for (const id of ['ad-a2', 'ad-b1']) {
        const f = fakePrisma(tables('ENTERED'));
        await expect(submit(f.prisma, id)).rejects.toMatchObject({
          code: ErrorCode.GRADE_ASSESSMENT_NOT_FOUND,
        });
        expect(f.seen.filter((s) => WRITE_OPS.includes(s.op))).toEqual([]);
        expect(f.seen.map((s) => s.table)).not.toContain('grade_versions');
      }
    });

    it('every target read carries the actor tenant_id and leaf-school predicate', async () => {
      const f = fakePrisma(tables('ENTERED'));
      await submit(f.prisma, 'ad-b1').catch(() => undefined);
      expect(f.seen.length).toBeGreaterThan(0);
      for (const s of f.seen)
        expect(s.where).toMatchObject({
          id: 'ad-b1',
          tenant_id: TENANT_A,
          organization_id: A1,
        });
    });
  });
});
