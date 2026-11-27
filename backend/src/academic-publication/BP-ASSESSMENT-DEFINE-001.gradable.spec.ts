import { randomUUID } from 'crypto';
import {
  CLASS,
  FakeAcademicDb,
  LEARNER_A,
  SCHOOL,
  SUBJECT,
  TEACHER,
  TENANT,
  actorFor,
  allowAssignment,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import {
  createDefinitionIdentity,
  insertDefinitionVersion,
} from '../academic/assessment-definition-persistence.helper';
import { GradeDraftService } from './grade-draft.service';
import { loadScopedAssessment } from './grade-target.helper';
import type { DefineAssessmentDto } from '../academic/dto/academic-structure.dto';

/**
 * BP-ASSESSMENT-DEFINE-001 (feature 02 FR-002/FR-004) x BP-GRADE-DRAFT-001 (feature 01 FR-004):
 * a defined assessment is the gradable target; its id is the grade_versions.assessment_id.
 */
describe('BP-ASSESSMENT-DEFINE-001 gradable target', () => {
  let db: FakeAcademicDb;
  const defineRow = async (maxScore = '20', organizationId = SCHOOL) => {
    const id = randomUUID();
    const dto: DefineAssessmentDto = {
      organization_id: organizationId,
      period_id: uuid(),
      subject_id: SUBJECT,
      cohort_id: CLASS,
      component_key: 'test',
      policy_version_id: uuid(),
      max_score: maxScore,
      unit: 'marks',
      weight: '30',
      assessment_date: '2026-10-15',
      responsible_actor_ids: [TEACHER],
      intent_id: uuid(),
    };
    const tx = db as never;
    await createDefinitionIdentity(tx, TEACHER, TENANT, dto, id);
    await insertDefinitionVersion(tx, TEACHER, TENANT, organizationId, id, {
      version: 1,
      supersedes_version: null,
      policy_version_id: dto.policy_version_id,
      max_score: maxScore,
      unit: 'marks',
      weight: '30',
      assessment_date: '2026-10-15',
    });
    return id;
  };

  beforeEach(() => {
    db = new FakeAcademicDb();
    seedSchool(db);
    Object.defineProperty(db, '$queryRaw', {
      value: jest.fn(async () => [{ id: SCHOOL }]),
    });
    db.tables.assessments = []; // no legacy row: only the definition store exists
    allowAssignment();
  });
  afterEach(() => jest.restoreAllMocks());

  it('BP-ASSESSMENT-DEFINE-001 FR-002 row 1: a newly defined assessment receives a grade draft bound to the definition id and its maximum', async () => {
    const definitionId = await defineRow('20');
    const service = new GradeDraftService(db.asPrisma());
    const view = await service.saveDraft(
      actorFor(TEACHER),
      definitionId,
      LEARNER_A,
      {
        intent_id: uuid(),
        base_version: null,
        value: '15',
        drafted_max_value: '20',
      } as never,
    );
    expect(view).toMatchObject({
      state: 'DRAFT',
      value: '15',
      max_value: '20',
    });
    expect(db.rows('grade_versions')[0].assessment_id).toBe(definitionId);
  });

  it('BP-ASSESSMENT-DEFINE-001 FR-004 row 2: a definition of another school is not gradable (404, tenant and school predicated)', async () => {
    const foreign = await defineRow('20', uuid());
    await expect(
      loadScopedAssessment(db as never, actorFor(TEACHER), foreign),
    ).rejects.toMatchObject({ code: 'GRADE.ASSESSMENT.NOT_FOUND' });
  });
});
