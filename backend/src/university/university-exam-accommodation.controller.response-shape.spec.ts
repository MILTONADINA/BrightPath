import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamAccommodationController } from './university-exam-accommodation.controller';
import { UniversityExamAccommodationService } from './university-exam-accommodation.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  idOf,
  routeArrayMismatches,
  shapeUuid,
} from './university-exam-shape.spec-helper';

/** INV-CONTRACT-023: accommodation decisions and the operational projection publish what the service returns. */
describe('INV-CONTRACT-023 university exam accommodation responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('recordDecision: first write and replay return the decision row', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamAccommodationService(w.prisma);
      const registration = w.seed('university_exam_registrations', {
        tenant_id: w.context.tenantId,
      });
      const dto = {
        expected_version: 0,
        decision_status: 'approved' as const,
        operational_adjustments: ['extra_time' as const],
        reason: ' Documented need ',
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
            UniversityExamAccommodationController,
            'recordDecision',
            body,
          ),
        ).toEqual([]);
      }
    });

    it('projectForTimetable: a seat with an approved decision and a seat with none', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamAccommodationService(w.prisma);
      const tenant_id = w.context.tenantId;
      const slot = w.seed('university_exam_timetable', { tenant_id });
      const decided = shapeUuid();
      w.seed('university_exam_seat_reservations', {
        tenant_id,
        timetable_id: slot.id,
        registration_id: decided,
        seat_number: 1,
      });
      w.seed('university_exam_seat_reservations', {
        tenant_id,
        timetable_id: slot.id,
        registration_id: shapeUuid(),
        seat_number: 2,
      });
      w.seed('university_exam_accommodation_decisions', {
        tenant_id,
        registration_id: decided,
        decision_status: 'approved',
        operational_adjustments: ['extra_time'],
        decision_version: 1,
      });
      const rows = await service.projectForTimetable(w.context, slot.id);
      expect(rows.map((row) => row.status)).toEqual(['approved', 'none']);
      expect(
        routeArrayMismatches(
          UniversityExamAccommodationController,
          'projectForTimetable',
          rows,
        ),
      ).toEqual([]);
    });
  });
});
