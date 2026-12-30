import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamAttemptsService } from './university-exam-attempts.service';
import { UniversityExamDecisionsController } from './university-exam-decisions.controller';
import { UniversityExamDecisionsService } from './university-exam-decisions.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  idOf,
  shapeUuid,
} from './university-exam-shape.spec-helper';

/** INV-CONTRACT-023: attempts and registration decisions publish their stored rows. */
describe('INV-CONTRACT-023 university exam decision responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('recordAttempt: first write and replay', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamAttemptsService(w.prisma);
      const registration = w.seed('university_exam_registrations', {
        tenant_id: w.context.tenantId,
        status: 'approved',
      });
      const dto = {
        attempt_kind: 'retake' as const,
        reason: ' Failed first sitting ',
        intent_id: shapeUuid(),
      };
      const first = await service.recordAttempt(
        w.context,
        registration.id,
        dto,
      );
      const replay = await service.recordAttempt(
        w.context,
        registration.id,
        dto,
      );
      expect(idOf(replay)).toBe(idOf(first));
      for (const body of [first, replay]) {
        expect(
          routeResponseMismatches(
            UniversityExamDecisionsController,
            'recordAttempt',
            body,
          ),
        ).toEqual([]);
      }
    });

    it('recordDecision: first write and replay', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamDecisionsService(w.prisma);
      const registration = w.seed('university_exam_registrations', {
        tenant_id: w.context.tenantId,
        status: 'pending',
      });
      const dto = {
        to_status: 'approved' as const,
        reason: ' Eligible ',
        intent_id: shapeUuid(),
      };
      const first = await service.recordDecision(
        w.context,
        registration.id,
        dto,
      );
      const replay = await service.recordDecision(
        w.context,
        registration.id,
        dto,
      );
      expect(idOf(replay)).toBe(idOf(first));
      for (const body of [first, replay]) {
        expect(
          routeResponseMismatches(
            UniversityExamDecisionsController,
            'recordDecision',
            body,
          ),
        ).toEqual([]);
      }
    });
  });
});
