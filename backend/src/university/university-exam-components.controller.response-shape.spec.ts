import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamComponentsController } from './university-exam-components.controller';
import { UniversityExamComponentsService } from './university-exam-components.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  idOf,
  routeArrayMismatches,
  shapeUuid,
} from './university-exam-shape.spec-helper';

/** INV-CONTRACT-023: component create (and replay) and list publish the component row. */
describe('INV-CONTRACT-023 university exam component responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('createComponent: first write and replay; listComponents: the stored rows', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamComponentsService(w.prisma);
      const tenant_id = w.context.tenantId;
      const period = w.seed('university_exam_periods', { tenant_id });
      const offering = w.seed('course_offerings', { tenant_id });
      const dto = {
        exam_period_id: period.id,
        course_offering_id: offering.id,
        component_key: 'paper-1',
        name: ' Paper 1 ',
        intent_id: shapeUuid(),
      };
      const first = await service.createComponent(w.context, dto);
      const replay = await service.createComponent(w.context, dto);
      expect(idOf(replay)).toBe(idOf(first));
      for (const body of [first, replay]) {
        expect(
          routeResponseMismatches(
            UniversityExamComponentsController,
            'createComponent',
            body,
          ),
        ).toEqual([]);
      }
      const listed = await service.listComponents(w.context, period.id);
      expect(listed).toHaveLength(1);
      expect(
        routeArrayMismatches(
          UniversityExamComponentsController,
          'listComponents',
          listed,
        ),
      ).toEqual([]);
    });
  });
});
