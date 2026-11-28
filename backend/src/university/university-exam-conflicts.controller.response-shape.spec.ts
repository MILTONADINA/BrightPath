import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamConflictsController } from './university-exam-conflicts.controller';
import { UniversityExamConflictsService } from './university-exam-conflicts.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  idOf,
  shapeUuid,
} from './university-exam-shape.spec-helper';

/** INV-CONTRACT-023: a conflict declaration (and its replay) publishes the declaration row. */
describe('INV-CONTRACT-023 university exam conflict responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('declareConflict: first write and replay', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamConflictsService(w.prisma);
      const tenant_id = w.context.tenantId;
      const school = w.seed('organizations', { tenant_id });
      const registration = w.seed('university_exam_registrations', {
        tenant_id,
      });
      const dto = {
        organization_id: school.id,
        declared_user_id: shapeUuid(),
        conflict_kind: 'candidate' as const,
        reason: ' Related to the candidate ',
        intent_id: shapeUuid(),
      };
      const first = await service.declareConflict(
        w.context,
        registration.id,
        dto,
      );
      const replay = await service.declareConflict(
        w.context,
        registration.id,
        dto,
      );
      expect(idOf(replay)).toBe(idOf(first));
      for (const body of [first, replay]) {
        expect(
          routeResponseMismatches(
            UniversityExamConflictsController,
            'declareConflict',
            body,
          ),
        ).toEqual([]);
      }
    });
  });
});
