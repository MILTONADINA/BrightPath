import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamCustodyService } from './university-exam-custody.service';
import { UniversityExamIntegrityController } from './university-exam-integrity.controller';
import { UniversityExamIntegrityService } from './university-exam-integrity.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  routeArrayMismatches,
  shapeUuid,
} from './university-exam-shape.spec-helper';

/** INV-CONTRACT-023: incidents publish `projectIncident`; custody gaps publish the gap row. */
describe('INV-CONTRACT-023 university exam integrity responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('recordIncident (first and replay) and listIncidents', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamIntegrityService(w.prisma);
      const tenant_id = w.context.tenantId;
      const slot = w.seed('university_exam_timetable', { tenant_id });
      const registration = w.seed('university_exam_registrations', {
        tenant_id,
      });
      const dto = {
        timetable_id: slot.id,
        registration_id: registration.id,
        incident_kind: 'suspicion' as const,
        reason: ' Notes seen ',
        evidence_ref: ' cctv-4 ',
        intent_id: shapeUuid(),
      };
      for (const body of [
        await service.recordIncident(w.context, dto),
        await service.recordIncident(w.context, dto),
      ]) {
        expect(
          routeResponseMismatches(
            UniversityExamIntegrityController,
            'recordIncident',
            body,
          ),
        ).toEqual([]);
      }
      const listed = await service.listIncidents(w.context, slot.id);
      expect(listed).toHaveLength(1);
      expect(
        routeArrayMismatches(
          UniversityExamIntegrityController,
          'listIncidents',
          listed,
        ),
      ).toEqual([]);
    });

    it('recordCustodyGap: first write and replay', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamCustodyService(w.prisma);
      const slot = w.seed('university_exam_timetable', {
        tenant_id: w.context.tenantId,
      });
      const dto = {
        handover_kind: 'paper' as const,
        gap_from_actor: 'invigilator-a',
        gap_to_actor: 'courier-b',
        gap_reason: ' Courier delayed ',
        intent_id: shapeUuid(),
      };
      for (const body of [
        await service.recordGap(w.context, slot.id, dto),
        await service.recordGap(w.context, slot.id, dto),
      ]) {
        expect(
          routeResponseMismatches(
            UniversityExamIntegrityController,
            'recordCustodyGap',
            body,
          ),
        ).toEqual([]);
      }
    });
  });
});
