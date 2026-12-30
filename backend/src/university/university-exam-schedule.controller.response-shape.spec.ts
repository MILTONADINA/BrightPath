import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamScheduleController } from './university-exam-schedule.controller';
import { UniversityExamScheduleService } from './university-exam-schedule.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
} from './university-exam-shape.spec-helper';

// The currency check only asserts (its own specs cover it); here it passes so
// the spec reaches the row `publishSlot` returns after publishing.
jest.mock('./university-exam-schedule-publish.helper', () => ({
  assertScheduleCurrent: jest.fn().mockResolvedValue(undefined),
}));

/** INV-CONTRACT-023: publishing a slot (or re-publishing a published one) returns the slot row. */
describe('INV-CONTRACT-023 university exam schedule responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('publishSlot: first publication and an already published slot', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamScheduleService(w.prisma);
      const slot = w.seed('university_exam_timetable', {
        tenant_id: w.context.tenantId,
        published_at: null,
      });
      const first = await service.publishSlot(w.context, slot.id);
      expect(first?.published_at).toBeInstanceOf(Date);
      const again = await service.publishSlot(w.context, slot.id);
      for (const body of [first, again]) {
        expect(
          routeResponseMismatches(
            UniversityExamScheduleController,
            'publishSlot',
            body,
          ),
        ).toEqual([]);
      }
    });
  });
});
