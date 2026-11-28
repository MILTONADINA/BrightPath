import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiaryAwardClassificationService } from './tertiary-award-classification.service';
import { TertiaryAwardController } from './tertiary-award.controller';
import { TertiaryAwardService } from './tertiary-award.service';
import { tertiaryClock } from './tertiary-db.helper';
import { shapeWorld } from './tertiary-shape.spec-helper';
import { SCHOOL } from './tertiary.spec-helper';

/** INV-CONTRACT-023: classification and award routes publish what their services return. */
const NOW = new Date('2026-06-15T10:00:00Z');
const result = (course_ref: string, attempt_no: number, score: string) => ({
  course_ref,
  attempt_no,
  score,
  weight: '1',
  scale_version: 'scale-v3',
  rounding_version: 'round-v2',
});

describe('INV-CONTRACT-023 tertiary award responses match their published DTOs', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('classify and award: provenance with repeat attempts, a recorded award and a correction', async () => {
    const w = shapeWorld();
    w.seedPolicy('grading');
    const policy = w.seedPolicy('award');
    const args = [w.prisma, w.audit as never] as const;
    const classifications = new TertiaryAwardClassificationService(...args);
    const classify = () =>
      classifications.classify(w.actor, {
        organization_id: SCHOOL,
        learner_ref: 'learner-1',
        award_ref: 'BSC-1',
        policy_version_id: policy.id,
        results: [
          result('C1', 1, '50'),
          result('C1', 2, '64'),
          result('C2', 1, '71'),
        ],
        intent_id: 'intent-classify-1',
      } as never);
    const classified = await classify();
    const replay = await classify();
    expect(classified.provenance).toHaveLength(2);
    for (const body of [classified, replay]) {
      expect(
        routeResponseMismatches(TertiaryAwardController, 'classify', body),
      ).toEqual([]);
    }
    const awards = new TertiaryAwardService(...args);
    const awarded = await awards.record(w.actor, {
      organization_id: SCHOOL,
      classification_id: classified.id,
      audience: 'class-2026',
      intent_id: 'intent-award-1',
    });
    const corrected = await awards.record(w.actor, {
      organization_id: SCHOOL,
      classification_id: classified.id,
      audience: 'class-2026',
      supersedes_id: awarded.id,
      intent_id: 'intent-award-2',
    });
    expect(corrected.supersedes_id).toBe(awarded.id);
    for (const body of [awarded, corrected]) {
      expect(
        routeResponseMismatches(TertiaryAwardController, 'award', body),
      ).toEqual([]);
    }
  });
});
