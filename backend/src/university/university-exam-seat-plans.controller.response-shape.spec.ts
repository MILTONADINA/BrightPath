import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamSeatPlansController } from './university-exam-seat-plans.controller';
import { UniversityExamSeatPlansService } from './university-exam-seat-plans.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  routeArrayMismatches,
  shapeUuid,
} from './university-exam-shape.spec-helper';

/**
 * INV-CONTRACT-023: propose (with planned items, or the stored row on
 * replay), list, read (with stored items) and publish (first and replay).
 */
describe('INV-CONTRACT-023 university exam seat plan responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('proposePlan, listPlans, getPlan and publishPlan', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamSeatPlansService(w.prisma);
      const tenant_id = w.context.tenantId;
      const check = (handler: string, body: unknown) =>
        expect(
          routeResponseMismatches(
            UniversityExamSeatPlansController,
            handler,
            body,
          ),
        ).toEqual([]);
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
      for (let i = 0; i < 2; i += 1) {
        w.seed('university_exam_registrations', {
          tenant_id,
          exam_period_id: periodId,
          status: 'approved',
        });
      }
      w.seed('university_exam_invigilators', {
        tenant_id,
        tertiary_exam_timetable_id: slot.id,
        staff_id: shapeUuid(),
        lifecycle_status: 'assigned',
      });

      const proposeDto = { intent_id: shapeUuid(), invigilators_required: 1 };
      const proposed = await service.proposePlan(
        w.context,
        slot.id,
        proposeDto,
      );
      expect(proposed).toHaveProperty('items');
      const replayed = await service.proposePlan(
        w.context,
        slot.id,
        proposeDto,
      );
      expect(replayed).not.toHaveProperty('items');
      for (const body of [proposed, replayed]) check('proposePlan', body);

      const listed = await service.listPlans(w.context, slot.id);
      expect(
        routeArrayMismatches(
          UniversityExamSeatPlansController,
          'listPlans',
          listed,
        ),
      ).toEqual([]);
      check('getPlan', await service.getPlan(w.context, slot.id, proposed.id));

      const publishDto = { intent_id: shapeUuid() };
      const published = await service.publishPlan(
        w.context,
        slot.id,
        proposed.id,
        publishDto,
      );
      expect(published.replayed).toBe(false);
      const republished = await service.publishPlan(
        w.context,
        slot.id,
        proposed.id,
        publishDto,
      );
      expect(republished.replayed).toBe(true);
      for (const body of [published, republished]) check('publishPlan', body);
    });
  });
});
