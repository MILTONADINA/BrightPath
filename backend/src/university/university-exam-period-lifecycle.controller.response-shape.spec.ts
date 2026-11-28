import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamPeriodLifecycleController } from './university-exam-period-lifecycle.controller';
import { UniversityExamPeriodLifecycleService } from './university-exam-period-lifecycle.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
} from './university-exam-shape.spec-helper';

/** INV-CONTRACT-023: publish, cancel and supersede each publish the period row. */
describe('INV-CONTRACT-023 university exam period responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('publish, cancel and supersede', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamPeriodLifecycleService(w.prisma);
      const tenant_id = w.context.tenantId;
      const windowed = {
        tenant_id,
        window_opens_at: new Date('2026-04-01T06:00:00.000Z'),
        window_closes_at: new Date('2026-04-10T06:00:00.000Z'),
      };
      const draft = w.seed('university_exam_periods', {
        ...windowed,
        status: 'draft',
      });
      const toCancel = w.seed('university_exam_periods', {
        tenant_id,
        status: 'draft',
      });
      const published = w.seed('university_exam_periods', {
        ...windowed,
        status: 'published',
      });
      const cases: Array<[string, () => Promise<unknown>]> = [
        ['publish', () => service.publish(w.context, draft.id)],
        ['cancel', () => service.cancel(w.context, toCancel.id)],
        [
          'supersede',
          () =>
            service.supersede(w.context, published.id, {
              window_opens_at: '2026-05-01T06:00:00.000Z',
              window_closes_at: '2026-05-10T06:00:00.000Z',
            }),
        ],
      ];
      // Collected, then asserted once outside the loop: all three transitions
      // were really checked (an empty `cases` could not pass).
      const checked: Array<[string, string[]]> = [];
      for (const [handler, run] of cases) {
        checked.push([
          handler,
          routeResponseMismatches(
            UniversityExamPeriodLifecycleController,
            handler,
            await run(),
          ),
        ]);
      }
      expect(checked).toEqual([
        ['publish', []],
        ['cancel', []],
        ['supersede', []],
      ]);
    });
  });
});
