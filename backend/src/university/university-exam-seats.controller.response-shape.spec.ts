import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamSeatsController } from './university-exam-seats.controller';
import { UniversityExamSeatsService } from './university-exam-seats.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  shapeUuid,
} from './university-exam-shape.spec-helper';

/** INV-CONTRACT-023: seat reservation (and replay) returns the reservation row; the seat list wraps them. */
describe('INV-CONTRACT-023 university exam seat responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('reserveSeat (first write and replay), listSeats empty and populated', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamSeatsService(w.prisma);
      const tenant_id = w.context.tenantId;
      const periodId = shapeUuid();
      const venue = w.seed('university_exam_venues', {
        tenant_id,
        capacity: 30,
        is_active: true,
      });
      const slot = w.seed('university_exam_timetable', {
        tenant_id,
        exam_period_id: periodId,
        exam_venue_id: venue.id,
        published_at: new Date('2026-05-20T10:00:00.000Z'),
      });
      const registration = w.seed('university_exam_registrations', {
        tenant_id,
        exam_period_id: periodId,
        status: 'approved',
      });
      const empty = await service.listSeats(w.context, slot.id);
      const dto = {
        registration_id: registration.id,
        seat_number: 4,
        intent_id: shapeUuid(),
      };
      for (const body of [
        await service.reserveSeat(w.context, slot.id, dto),
        await service.reserveSeat(w.context, slot.id, dto),
      ]) {
        expect(
          routeResponseMismatches(
            UniversityExamSeatsController,
            'reserveSeat',
            body,
          ),
        ).toEqual([]);
      }
      const listed = await service.listSeats(w.context, slot.id);
      expect(listed.seats).toHaveLength(1);
      for (const body of [empty, listed]) {
        expect(
          routeResponseMismatches(
            UniversityExamSeatsController,
            'listSeats',
            body,
          ),
        ).toEqual([]);
      }
    });
  });
});
