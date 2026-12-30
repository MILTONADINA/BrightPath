import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  shapeUuid,
} from './university-exam-shape.spec-helper';
import { UniversityExamSittingAttendanceController } from './university-exam-sitting-attendance.controller';
import { UniversityExamSittingAttendanceService } from './university-exam-sitting-attendance.service';

/** INV-CONTRACT-023: sitting attendance (and its replay) publishes the attendance row. */
describe('INV-CONTRACT-023 university exam sitting attendance responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('recordAttendance: first write and replay', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamSittingAttendanceService(w.prisma);
      const tenant_id = w.context.tenantId;
      const slot = w.seed('university_exam_timetable', {
        tenant_id,
        published_at: new Date('2026-05-20T10:00:00.000Z'),
      });
      const registrationId = shapeUuid();
      w.seed('university_exam_seat_reservations', {
        tenant_id,
        timetable_id: slot.id,
        registration_id: registrationId,
      });
      const dto = {
        registration_id: registrationId,
        attendance_status: 'present' as const,
        intent_id: shapeUuid(),
      };
      for (const body of [
        await service.record(w.context, slot.id, dto),
        await service.record(w.context, slot.id, dto),
      ]) {
        expect(
          routeResponseMismatches(
            UniversityExamSittingAttendanceController,
            'recordAttendance',
            body,
          ),
        ).toEqual([]);
      }
    });
  });
});
