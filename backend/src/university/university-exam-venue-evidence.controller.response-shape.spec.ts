import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  shapeUuid,
} from './university-exam-shape.spec-helper';
import { UniversityExamVenueEvidenceController } from './university-exam-venue-evidence.controller';
import { UniversityExamVenueEvidenceService } from './university-exam-venue-evidence.service';

/** INV-CONTRACT-023: venue evidence (and its replay) returns the evidence row; withdrawal returns `{ id, withdrawn }`. */
describe('INV-CONTRACT-023 university exam venue evidence responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('recordEvidence (first write and replay) and withdrawEvidence', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamVenueEvidenceService(w.prisma);
      const venue = w.seed('university_exam_venues', {
        tenant_id: w.context.tenantId,
      });
      const dto = {
        evidence_kind: 'safety_inspection' as const,
        evidence_ref: ' inspection-2026 ',
        valid_from: '2026-01-01T00:00:00.000Z',
        valid_until: '2026-12-31T00:00:00.000Z',
        intent_id: shapeUuid(),
      };
      const recorded = await service.recordEvidence(w.context, venue.id, dto);
      for (const body of [
        recorded,
        await service.recordEvidence(w.context, venue.id, dto),
      ]) {
        expect(
          routeResponseMismatches(
            UniversityExamVenueEvidenceController,
            'recordEvidence',
            body,
          ),
        ).toEqual([]);
      }
      const current = w.seed('university_exam_venue_evidence', {
        tenant_id: w.context.tenantId,
        exam_venue_id: venue.id,
        withdrawn_at: null,
      });
      expect(
        routeResponseMismatches(
          UniversityExamVenueEvidenceController,
          'withdrawEvidence',
          await service.withdrawEvidence(w.context, current.id),
        ),
      ).toEqual([]);
    });
  });
});
