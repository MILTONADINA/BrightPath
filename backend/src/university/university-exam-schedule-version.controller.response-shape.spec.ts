import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamScheduleVersionController } from './university-exam-schedule-version.controller';
import { UniversityExamScheduleVersionService } from './university-exam-schedule-version.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  shapeUuid,
} from './university-exam-shape.spec-helper';

// The per-slot currency check reads timezone, calendar, venue safety and staff
// authority; it only asserts, and its own specs cover it. Here it passes, so
// the spec reaches the value `publishScheduleVersionTx` returns.
jest.mock('./university-exam-schedule-publish.helper', () => ({
  assertScheduleCurrent: jest.fn().mockResolvedValue(undefined),
}));

/** INV-CONTRACT-023: a published schedule version and its replay publish the version summary. */
describe('INV-CONTRACT-023 university exam schedule version responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('publish: first write and replay', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamScheduleVersionService(w.prisma);
      const tenant_id = w.context.tenantId;
      w.seed('university_exam_mode_custody_profiles', {
        tenant_id,
        exam_mode: 'written',
      });
      const slots = [
        ['2026-06-01T07:00:00.000Z', '2026-06-01T09:00:00.000Z'],
        ['2026-06-01T11:00:00.000Z', '2026-06-01T13:00:00.000Z'],
      ].map(([start, end]) =>
        w.seed('university_exam_timetable', {
          tenant_id,
          exam_mode: 'written',
          published_at: null,
          start_instant: new Date(start),
          end_instant: new Date(end),
        }),
      );
      const dto = { slot_ids: slots.map((s) => s.id), intent_id: shapeUuid() };
      const first = await service.publishVersion(w.context, dto);
      expect(first.replayed).toBe(false);

      // The replay reads the version with its slot relation; the in-memory
      // double has no relations, so hand it the stored version plus its slots.
      const versions = w.table('university_exam_schedule_versions');
      const memberSlots = w.table('university_exam_schedule_version_slots');
      versions.findFirst.mockResolvedValueOnce({
        ...versions.rows[0],
        slots: memberSlots.rows.map((row) => ({ ...row })),
      });
      const replay = await service.publishVersion(w.context, dto);
      expect(replay.replayed).toBe(true);
      for (const body of [first, replay]) {
        expect(
          routeResponseMismatches(
            UniversityExamScheduleVersionController,
            'publish',
            body,
          ),
        ).toEqual([]);
      }
    });
  });
});
