import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamArrangementsService } from './university-exam-arrangements.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  shapeUuid,
} from './university-exam-shape.spec-helper';
import { UniversityExamSlipsController } from './university-exam-slips.controller';
import { UniversityExamSlipsService } from './university-exam-slips.service';

/** INV-CONTRACT-023: slips and arrangement requests (and their replays) publish their stored rows. */
describe('INV-CONTRACT-023 university exam slip responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('issueSlip and requestArrangement: first write and replay', async () => {
      const w = examShapeWorld(nulls);
      const slips = new UniversityExamSlipsService(w.prisma);
      const arrangements = new UniversityExamArrangementsService(w.prisma);
      const registration = w.seed('university_exam_registrations', {
        tenant_id: w.context.tenantId,
        status: 'approved',
        student_id: shapeUuid(),
      });
      const check = (handler: string, body: unknown) =>
        expect(
          routeResponseMismatches(UniversityExamSlipsController, handler, body),
        ).toEqual([]);
      const slipDto = { intent_id: shapeUuid() };
      check(
        'issueSlip',
        await slips.issueSlip(w.context, registration.id, slipDto),
      );
      check(
        'issueSlip',
        await slips.issueSlip(w.context, registration.id, slipDto),
      );
      const requestDto = { reason: ' Clash ', intent_id: shapeUuid() };
      for (let i = 0; i < 2; i += 1) {
        check(
          'requestArrangement',
          await arrangements.requestArrangement(
            w.context,
            registration.id,
            requestDto,
          ),
        );
      }
    });
  });
});
