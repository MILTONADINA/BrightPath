import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import type {
  RecognitionAwardRow,
  RecognitionScope,
  RecognitionStore,
} from './lms-analytics-recognition.helper';
import { RecognitionAwardsService } from './recognition-awards.service';
import { RecognitionController } from './recognition.controller';

/** INV-CONTRACT-023: award publication and correction publish what the service returns. */
const SCOPE: RecognitionScope = {
  tenantId: '10000000-0000-4000-8000-000000000001',
  organizationId: '70000000-0000-4000-8000-000000000001',
};
const STUDENT = '60000000-0000-4000-8000-000000000001';
const TEACHER = '40000000-0000-4000-8000-000000000001';
const DEFINITION = 'd0000000-0000-4000-8000-000000000001';
const NOW = new Date('2026-11-10T09:00:00Z');

class MemoryRecognitionStore implements RecognitionStore {
  awards: RecognitionAwardRow[] = [];
  async findDefinition() {
    return {
      id: DEFINITION,
      createdBy: '40000000-0000-4000-8000-000000000003',
      approvedBy: '40000000-0000-4000-8000-000000000002',
      altText: 'Completed three reading tasks on time',
      consentRef: 'consent-1',
      effectiveFrom: new Date('2026-11-01T00:00:00Z'),
      effectiveTo: null,
      criteriaKind: 'completion',
    };
  }
  async findAwardByIntent(_scope: RecognitionScope, intentId: string) {
    return this.awards.find((a) => a.intentId === intentId) ?? null;
  }
  async findAward(_scope: RecognitionScope, awardId: string) {
    return this.awards.find((a) => a.id === awardId) ?? null;
  }
  async findLatestAward() {
    return [...this.awards].sort((x, y) => y.versionNo - x.versionNo)[0];
  }
  async isConsentCurrent() {
    return true;
  }
  async insertAwardVersion(_scope: RecognitionScope, row: RecognitionAwardRow) {
    this.awards.push({ ...row });
  }
}

describe('INV-CONTRACT-023 recognition award responses match their published DTOs', () => {
  it('publish, its replay, a correction and its replay', async () => {
    const service = new RecognitionAwardsService(new MemoryRecognitionStore());
    const publish = () =>
      service.publishAward(
        SCOPE,
        TEACHER,
        {
          intentId: '80000000-0000-4000-8000-000000000001',
          definitionId: DEFINITION,
          studentId: STUDENT,
        },
        NOW,
      );
    const published = await publish();
    const publishReplay = await publish();
    const correct = () =>
      service.correctAward(
        SCOPE,
        TEACHER,
        published.awardId,
        {
          intentId: '80000000-0000-4000-8000-000000000002',
          reason: 'Wrong learner record linked',
        },
        NOW,
      );
    const corrected = await correct();
    const correctReplay = await correct();
    expect(corrected.version).toBe(2);
    expect(correctReplay.awardId).toBe(corrected.awardId);
    const mismatches = [
      ...[published, publishReplay].flatMap((body) =>
        routeResponseMismatches(RecognitionController, 'publishAward', body),
      ),
      ...[corrected, correctReplay].flatMap((body) =>
        routeResponseMismatches(RecognitionController, 'correctAward', body),
      ),
    ];
    expect(mismatches).toEqual([]);
  });
});
