import {
  ASSESSMENT,
  FakeAcademicDb,
  LEARNER_A,
  TEACHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
} from './academic-publication.spec-helper';
import { loadScopedVersion, versionScope } from './grade-version-store.helper';
import { loadScopedAssessment } from './grade-target.helper';

/** FR-016 (INV-TENANCY-001, ADR-006): tenant AND leaf school on every read and write. */
describe('FR-016 tenant and school scope', () => {
  afterEach(() => jest.restoreAllMocks());

  it('derives both scope predicates from the request snapshot', () => {
    expect(versionScope(actorFor(TEACHER))).toEqual({
      tenant_id: actorFor(TEACHER).tenantId,
      organization_id: actorFor(TEACHER).organizationId,
    });
  });

  it('stamps every appended version with tenant and school', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    await driveLifecycle(db, 'PUBLISHED');
    for (const table of [
      'grade_versions',
      'grade_reviews',
      'grade_publications',
      'grade_current_projections',
    ]) {
      expect(Array.from(db.rows(table)).length).toBeGreaterThan(0);
      for (const row of db.rows(table)) {
        expect(row.tenant_id).toBe(actorFor(TEACHER).tenantId);
        expect(row.organization_id).toBe(actorFor(TEACHER).organizationId);
      }
    }
  });

  it("does not find another school's assessment or version", async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    const ids = await driveLifecycle(db, 'DRAFT');
    const otherSchool = {
      ...actorFor(TEACHER),
      organizationId: '99999999-9999-4999-8999-999999999999',
    };
    await expect(
      loadScopedAssessment(db.asPrisma(), otherSchool, ASSESSMENT),
    ).rejects.toMatchObject({
      code: 'GRADE.ASSESSMENT.NOT_FOUND',
    });
    await expect(
      loadScopedVersion(db.asPrisma(), otherSchool, ids[LEARNER_A]),
    ).rejects.toMatchObject({
      code: 'GRADE.VERSION.NOT_FOUND',
    });
  });
});
