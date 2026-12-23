/**
 * Feature 01 FR-019 / FR-016 (INV-TENANCY-001): the published read the portal
 * grade list depends on is scoped by tenant AND school leaf at EVERY query, not
 * only at the assessment lookup. Each case seeds one row of another tenant or
 * school that only the predicate under test keeps out.
 */
import { Prisma } from '@prisma/client';
import {
  actorFor,
  ASSESSMENT,
  CLASS,
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
  PUBLISHER,
  SCHOOL,
  seedSchool,
  SUBJECT,
  TENANT,
} from './academic-publication.spec-helper';
import { GradePublishedReadService } from './grade-published-read.service';
import { loadScopedAssessment } from './grade-target.helper';

const OTHER_TENANT = '19999999-9999-4999-8999-999999999999';
const OTHER_SCHOOL = '29999999-9999-4999-8999-999999999999';
/** Sorts before the seeded learners, so it would take a page slot and a cursor. */
const FOREIGN_LEARNER = '00000000-0000-4000-8000-000000000001';
const DEFINITION = '39999999-9999-4999-8999-999999999999';

const actor = actorFor(PUBLISHER);
const FOREIGN = [
  ['another tenant', { tenant_id: OTHER_TENANT, organization_id: SCHOOL }],
  ['a sibling school', { tenant_id: TENANT, organization_id: OTHER_SCHOOL }],
] as const;
type Scope = { tenant_id: string; organization_id: string };
const OWN: Scope = { tenant_id: TENANT, organization_id: SCHOOL };

const version = (id: string, learner: string, scope: Scope, number = 1) => ({
  id,
  ...scope,
  assessment_id: ASSESSMENT,
  learner_id: learner,
  version: number,
  state: 'PUBLISHED',
  source: 'MANUAL',
  value: new Prisma.Decimal('71'),
  max_value: new Prisma.Decimal('100'),
  base_version: null,
  supersedes_version_id: null,
  correction_of_version_id: null,
  appeal_id: null,
  reason: null,
  acted_by: PUBLISHER,
  acted_at: new Date('2026-11-23T10:00:00Z'),
});

const projection = (learner: string, versionId: string, scope: Scope) => ({
  ...scope,
  assessment_id: ASSESSMENT,
  learner_id: learner,
  current_version_id: versionId,
  projection_version: 1,
  state: 'PUBLISHED',
});

/** The actor's school with one published grade each for its two learners. */
function seeded(): FakeAcademicDb {
  const db = new FakeAcademicDb();
  seedSchool(db);
  db.tables.grade_versions = [
    version('version-a', LEARNER_A, OWN),
    version('version-b', LEARNER_B, OWN),
  ];
  db.tables.grade_current_projections = [
    projection(LEARNER_A, 'version-a', OWN),
    projection(LEARNER_B, 'version-b', OWN),
  ];
  return db;
}

const reads = (db: FakeAcademicDb) =>
  new GradePublishedReadService(db.asPrisma());

describe('FR-019 published read: every query carries tenant and school', () => {
  it.each(FOREIGN)(
    'FR-019 a projection of %s takes no page slot and leaks no learner id',
    async (_label, scope) => {
      const db = seeded();
      db.tables.grade_current_projections.push(
        projection(FOREIGN_LEARNER, 'version-foreign', scope),
      );

      const page = await reads(db).listPublished(actor, {
        assessment_id: ASSESSMENT,
        limit: 2,
      });

      expect(page.items.map((row) => row.learner_id)).toEqual([
        LEARNER_A,
        LEARNER_B,
      ]);
      expect(page.next_cursor).toBeNull();
    },
  );

  it.each(FOREIGN)(
    'FR-019 a projection pointing at a version of %s returns no value of it',
    async (_label, scope) => {
      const db = seeded();
      db.tables.grade_versions[0] = version('version-a', LEARNER_A, scope);

      const page = await reads(db).listPublished(actor, {
        assessment_id: ASSESSMENT,
      });

      expect(page.items.map((row) => row.learner_id)).toEqual([LEARNER_B]);
    },
  );

  it.each(FOREIGN)(
    'FR-019 history leaves out a version of %s',
    async (_label, scope) => {
      const db = seeded();
      db.tables.grade_versions.push(
        version('version-foreign', LEARNER_A, scope, 2),
      );

      const page = await reads(db).history(actor, LEARNER_A, {
        assessment_id: ASSESSMENT,
      });

      expect(page.items.map((row) => row.id)).toEqual(['version-a']);
    },
  );

  // The versions row is left in the actor's scope on purpose: only the scope on
  // the definition lookup itself can refuse this target.
  it.each(FOREIGN)(
    'FR-019 an assessment definition of %s is not a gradable target',
    async (_label, scope) => {
      const db = seeded();
      db.tables.assessment_definitions = [
        { id: DEFINITION, ...scope, cohort_id: CLASS, subject_id: SUBJECT },
      ];
      db.tables.assessment_definition_versions = [
        { definition_id: DEFINITION, ...OWN, max_score: 100, version: 1 },
      ];

      await expect(
        loadScopedAssessment(db.asPrisma(), actor, DEFINITION),
      ).rejects.toMatchObject({ code: 'GRADE.ASSESSMENT.NOT_FOUND' });
    },
  );

  it.each(FOREIGN)(
    'FR-019 a definition version of %s does not set the maximum mark',
    async (_label, scope) => {
      const db = seeded();
      db.tables.assessment_definitions = [
        { id: DEFINITION, ...OWN, cohort_id: CLASS, subject_id: SUBJECT },
      ];
      db.tables.assessment_definition_versions = [
        { definition_id: DEFINITION, ...OWN, max_score: 100, version: 1 },
        { definition_id: DEFINITION, ...scope, max_score: 5, version: 2 },
      ];

      const target = await loadScopedAssessment(
        db.asPrisma(),
        actor,
        DEFINITION,
      );

      expect(target.maxValue.toString()).toBe('100');
      expect(target.definitionVersion).toBe(1);
    },
  );
});
