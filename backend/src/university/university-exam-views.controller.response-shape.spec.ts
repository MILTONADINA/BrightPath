import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  shapeUuid,
} from './university-exam-shape.spec-helper';
import { UniversityExamViewsController } from './university-exam-views.controller';
import { UniversityExamViewsService } from './university-exam-views.service';

/**
 * INV-CONTRACT-023: the view cache policy (and its replay) returns the policy
 * row; the manifest covers no policy, a disabled policy and an enabled one.
 */
describe('INV-CONTRACT-023 university exam view responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    const check = (handler: string, body: unknown) =>
      expect(
        routeResponseMismatches(UniversityExamViewsController, handler, body),
      ).toEqual([]);

    it('recordPolicy: first write and replay', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamViewsService(w.prisma);
      const dto = {
        view_key: 'exam_periods' as const,
        expected_version: 0,
        cache_enabled: true,
        max_stale_seconds: 300,
        max_exposure_seconds: 3600,
        intent_id: shapeUuid(),
      };
      check('recordPolicy', await service.recordPolicy(w.context, dto));
      check('recordPolicy', await service.recordPolicy(w.context, dto));
    });

    it('manifest: no policies, then one enabled and one disabled', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamViewsService(w.prisma);
      const now = new Date('2026-05-20T10:00:00.000Z');
      check('manifest', await service.manifest(w.context, now));
      const tenant_id = w.context.tenantId;
      w.seed('university_exam_view_cache_policies', {
        tenant_id,
        view_key: 'exam_periods',
        cache_enabled: true,
      });
      w.seed('university_exam_view_cache_policies', {
        tenant_id,
        view_key: 'exam_timetable',
        cache_enabled: false,
      });
      const manifest = await service.manifest(w.context, now);
      expect(manifest.views.map((view) => view.reason)).toEqual([
        'POLICY_ENABLED',
        'CACHE_DISABLED',
      ]);
      check('manifest', manifest);
    });
  });
});
