/**
 * FR-014 / FR-007 / FR-008: the review-queue read lists only versions routed
 * to reviewers, scopes every query by tenant AND school, derives
 * `actor_is_preparer` on the server and carries no rank field.
 * Written for the integrator round; not run (owner order 2026-11-10).
 */
import { Prisma } from '@prisma/client';
import { GradeReviewQueueService } from './grade-review-queue.service';
import { findForbiddenGradeKeys } from './grade-version-view.helper';
import type { AcademicActor } from './academic-publication-actor.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ASSESSMENT = '33333333-3333-4333-8333-333333333333';
const LEARNER_A = '44444444-4444-4444-8444-444444444444';
const LEARNER_B = '55555555-5555-4555-8555-555555555555';
const REVIEWER = '66666666-6666-4666-8666-666666666666';

const actor: AcademicActor = {
  actorId: REVIEWER,
  tenantId: TENANT,
  organizationId: SCHOOL,
  roles: ['principal'],
  operation: 'academic-publication.grade.review-queue.read',
};

function version(id: string, learner: string, state: string) {
  return {
    id,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    assessment_id: ASSESSMENT,
    learner_id: learner,
    version: 2,
    state,
    source: 'PORTAL',
    value: new Prisma.Decimal('17.5'),
    max_value: new Prisma.Decimal('20'),
    base_version: 1,
    supersedes_version_id: null,
    correction_of_version_id: null,
    appeal_id: null,
    reason: null,
    acted_by: '77777777-7777-4777-8777-777777777777',
    acted_at: new Date('2026-11-01T08:00:00Z'),
  };
}

function makeDb() {
  return {
    assessment_definitions: { findFirst: jest.fn().mockResolvedValue(null) },
    assessments: {
      findFirst: jest.fn().mockResolvedValue({
        id: ASSESSMENT,
        class_section_id: '88888888-8888-4888-8888-888888888888',
        subject_id: '99999999-9999-4999-8999-999999999999',
        max_marks_exact: new Prisma.Decimal('20'),
      }),
    },
    academic_publication_policies: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'p1', version: 3, moderation_required: true }),
    },
    grade_current_projections: {
      findMany: jest.fn().mockResolvedValue([
        { learner_id: LEARNER_A, current_version_id: 'v-a' },
        { learner_id: LEARNER_B, current_version_id: 'v-b' },
      ]),
    },
    grade_versions: {
      findMany: jest
        .fn()
        .mockResolvedValueOnce([
          version('v-a', LEARNER_A, 'SUBMITTED'),
          version('v-b', LEARNER_B, 'MODERATED'),
        ])
        .mockResolvedValueOnce([{ learner_id: LEARNER_B }]),
    },
    grade_reviews: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

describe('FR-014 review-queue read', () => {
  it('scopes by tenant and school, never lists drafts, and derives the preparer flag', async () => {
    const db = makeDb();
    const service = new GradeReviewQueueService(db as never);
    const page = await service.list(actor, { assessment_id: ASSESSMENT });

    const projectionWhere =
      db.grade_current_projections.findMany.mock.calls[0][0].where;
    expect(projectionWhere).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      assessment_id: ASSESSMENT,
    });
    expect(projectionWhere.state.in).not.toContain('DRAFT');
    for (const call of db.grade_versions.findMany.mock.calls) {
      expect(call[0].where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    }
    expect(page.policy).toEqual({
      id: 'p1',
      version: 3,
      moderation_required: true,
    });
    expect(page.items.map((i) => i.actor_is_preparer)).toEqual([false, true]);
    expect(findForbiddenGradeKeys(page)).toEqual([]);
  });

  it('returns a null policy instead of a stage when none is signed', async () => {
    const db = makeDb();
    db.academic_publication_policies.findFirst.mockResolvedValue(null);
    const service = new GradeReviewQueueService(db as never);
    const page = await service.list(actor, { assessment_id: ASSESSMENT });
    expect(page.policy).toBeNull();
  });

  it('bounds the page at the requested limit and returns a keyset cursor', async () => {
    const db = makeDb();
    const service = new GradeReviewQueueService(db as never);
    const page = await service.list(actor, {
      assessment_id: ASSESSMENT,
      limit: 1,
    });
    expect(db.grade_current_projections.findMany.mock.calls[0][0].take).toBe(2);
    expect(page.next_cursor).toBe(LEARNER_A);
  });
});
