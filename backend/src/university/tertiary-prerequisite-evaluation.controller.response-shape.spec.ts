import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiaryPrerequisiteEvaluationController } from './tertiary-prerequisite-evaluation.controller';
import { UniversityPrerequisiteEvaluationService } from './university-prerequisite-evaluation.service';
import { universityTestRequest } from './university-test-context.spec-helper';
import { tertiaryShapeController } from './university-tertiary-shape.spec-helper';
import { achievementFact } from './university-qualification-facts.spec-helper';

const TENANT = 'tenant-1';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const leaf = { tenant_id: TENANT, organization_id: SCHOOL };

const evidence = (course: string) => ({
  ...leaf,
  student_id: LEARNER,
  course_key: course,
  achievement_version: 1,
  grade_state: 'published',
  passed: true,
  transfer_equivalency_id: null,
  transfer_corrected: false,
});

/** INV-CONTRACT-023: the evaluation route publishes `evaluationResult` (met and unmet). */
describe('INV-CONTRACT-023 tertiary prerequisite evaluation response matches its published DTO', () => {
  it('evaluate: met with evidence, its replay, and unmet without evidence', async () => {
    const tables = {
      students: [{ id: LEARNER, ...leaf, deleted_at: null }],
      tertiary_course_versions: [
        {
          ...leaf,
          course_key: 'MTH201',
          version: 1,
          prerequisites: ['MTH101', 'PHY101'],
        },
      ],
      tertiary_catalogue_publications: [{ ...leaf, publication_version: 4 }],
      university_qualification_facts: [
        ...[evidence('MTH101'), evidence('PHY101')].map(achievementFact),
      ],
    };
    const controller = await tertiaryShapeController(
      TertiaryPrerequisiteEvaluationController,
      [UniversityPrerequisiteEvaluationService],
      tables,
    );
    const req = universityTestRequest(
      TENANT,
      'registrar-1',
      'registrar',
      SCHOOL,
    );
    const body = (n: number) => ({
      intent_id: `intent-prereq-${n}`,
      organization_id: SCHOOL,
      student_id: LEARNER,
      course_key: 'MTH201',
      catalogue_publication_version: 4,
    });
    const met = await controller.evaluate(body(1), req);
    const replay = await controller.evaluate(body(1), req);
    tables.university_qualification_facts.length = 0;
    const unmet = await controller.evaluate(body(2), req);
    expect([met.outcome, replay.status, unmet.outcome]).toEqual([
      'met',
      'replayed',
      'unmet',
    ]);
    for (const result of [met, replay, unmet]) {
      expect(
        routeResponseMismatches(
          TertiaryPrerequisiteEvaluationController,
          'evaluate',
          result,
        ),
      ).toEqual([]);
    }
  });
});
