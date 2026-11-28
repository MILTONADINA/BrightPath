import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ORG, TENANT, rowId } from '../staff-memory-prisma.spec-helper';
import { recordAssessment } from './work-leave-assessment.helper';
import { WorkLeaveAssessmentController } from './work-leave-assessment.controller';
import {
  shapeActor,
  workLeaveShapeWorld,
} from './work-leave-shape.spec-helper';

/** INV-CONTRACT-023: a recorded assessment, its replay and a linked correction. */
describe('INV-CONTRACT-023 work-leave assessment record matches its published DTO', () => {
  it('record: first version, replay and correction', async () => {
    const { db, deps, staffId } = workLeaveShapeWorld();
    const criteria = db.seed('performance_criteria_versions', {
      tenant_id: TENANT,
      organization_id: ORG,
      purpose: 'DEVELOPMENT',
      state: 'PUBLISHED',
      criteria: [{ code: 'TEACHING' }],
      permitted_sources: ['LESSON_OBSERVATION'],
    });
    const body = {
      intent_id: rowId(),
      staff_id: staffId,
      purpose: 'DEVELOPMENT',
      criteria_version_id: criteria.id as string,
      source_refs: [{ kind: 'LESSON_OBSERVATION', ref: 'obs-1', version: '1' }],
      ratings: [{ criterion_code: 'TEACHING', rating: 'MEETS' }],
      reasons: 'Observed lesson',
    };
    const first = await recordAssessment(deps, shapeActor, body);
    const replay = await recordAssessment(deps, shapeActor, body);
    const correction = await recordAssessment(deps, shapeActor, {
      ...body,
      intent_id: rowId(),
      assessment_id: first.assessment_id,
      expected_version: 1,
    });
    expect(first.corrects_version_id).toBeNull();
    expect(correction.corrects_version_id).not.toBeNull();
    for (const response of [first, replay, correction]) {
      expect(
        routeResponseMismatches(
          WorkLeaveAssessmentController,
          'record',
          response,
        ),
      ).toEqual([]);
    }
  });
});
