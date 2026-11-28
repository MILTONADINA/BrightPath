import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamModeCustodyController } from './university-exam-mode-custody.controller';
import { UniversityExamModeCustodyService } from './university-exam-mode-custody.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  shapeUuid,
} from './university-exam-shape.spec-helper';

/** INV-CONTRACT-023: a mode custody profile (and its replay) publishes the profile row. */
describe('INV-CONTRACT-023 university exam mode custody responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('record: first write and replay', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamModeCustodyService(w.prisma);
      const dto = {
        exam_mode: 'digital' as const,
        expected_version: 0,
        custody_ref: 'custody-v1',
        identity_ref: 'identity-v1',
        accessible_participation_ref: 'access-v1',
        timing_ref: 'timing-v1',
        submission_receipt_ref: 'receipt-v1',
        interruption_recovery_ref: 'recovery-v1',
        intent_id: shapeUuid(),
      };
      for (const body of [
        await service.recordProfile(w.context, dto),
        await service.recordProfile(w.context, dto),
      ]) {
        expect(
          routeResponseMismatches(
            UniversityExamModeCustodyController,
            'record',
            body,
          ),
        ).toEqual([]);
      }
    });
  });
});
