import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamModesController } from './university-exam-modes.controller';
import { UniversityExamModesService } from './university-exam-modes.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  routeArrayMismatches,
  shapeUuid,
} from './university-exam-shape.spec-helper';

/** INV-CONTRACT-023: mode decisions and the activation list publish the activation row. */
describe('INV-CONTRACT-023 university exam mode responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('setMode (first write and replay) and listModes', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamModesService(w.prisma);
      const dto = {
        exam_mode: 'oral' as const,
        decision: 'approve' as const,
        authority_ref: ' senate-12 ',
        reason: ' Approved for viva ',
        intent_id: shapeUuid(),
      };
      for (const body of [
        await service.setMode(w.context, dto),
        await service.setMode(w.context, dto),
      ]) {
        expect(
          routeResponseMismatches(
            UniversityExamModesController,
            'setMode',
            body,
          ),
        ).toEqual([]);
      }
      const listed = await service.listModes(w.context);
      expect(listed).toHaveLength(1);
      expect(
        routeArrayMismatches(
          UniversityExamModesController,
          'listModes',
          listed,
        ),
      ).toEqual([]);
    });
  });
});
