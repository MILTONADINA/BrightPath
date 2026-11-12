import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  PublishAwardInput,
  RecognitionAwardRow,
  RecognitionDefinitionRow,
  RecognitionScope,
  RecognitionStore,
} from './lms-analytics-recognition.helper';
import { RecognitionAwardsService } from './recognition-awards.service';

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const STUDENT = '80000000-0000-4000-8000-000000000001';
const CREATOR = '40000000-0000-4000-8000-000000000001';
const APPROVER = '40000000-0000-4000-8000-000000000002';
const TEACHER = '40000000-0000-4000-8000-000000000003';
const DEFINITION = '90000000-0000-4000-8000-000000000001';
const RANKED_DEFINITION = '90000000-0000-4000-8000-000000000002';
const SCOPE: RecognitionScope = { tenantId: TENANT, organizationId: ORG };
const NOW = new Date('2026-11-10T09:00:00Z');

/** Store that predicates every lookup on tenant and leaf and keeps audience history. */
class AcceptanceStore implements RecognitionStore {
  definitions: RecognitionDefinitionRow[] = [];
  awards: RecognitionAwardRow[] = [];
  audience: Array<{ awardId: string; permittedFrom: Date; reason: string }> =
    [];
  consent = true;

  private inScope(scope: RecognitionScope): boolean {
    return scope.tenantId === TENANT && scope.organizationId === ORG;
  }

  async findDefinition(scope: RecognitionScope, id: string) {
    if (!this.inScope(scope)) return null;
    return this.definitions.find((d) => d.id === id) ?? null;
  }
  async findAwardByIntent(scope: RecognitionScope, intentId: string) {
    if (!this.inScope(scope)) return null;
    return this.awards.find((a) => a.intentId === intentId) ?? null;
  }
  async findAward(scope: RecognitionScope, awardId: string) {
    if (!this.inScope(scope)) return null;
    return this.awards.find((a) => a.id === awardId) ?? null;
  }
  async findLatestAward(
    scope: RecognitionScope,
    studentId: string,
    definitionId: string,
  ) {
    if (!this.inScope(scope)) return null;
    const matching = this.awards.filter(
      (a) => a.studentId === studentId && a.definitionId === definitionId,
    );
    return matching.sort((x, y) => y.versionNo - x.versionNo)[0] ?? null;
  }
  async isConsentCurrent() {
    return this.consent;
  }
  async insertAwardVersion(
    scope: RecognitionScope,
    row: RecognitionAwardRow,
    permittedFrom: Date,
    reason: string,
  ) {
    if (!this.inScope(scope)) throw new Error('out of scope');
    this.awards.push({ ...row });
    this.audience.push({ awardId: row.id, permittedFrom, reason });
  }
}

describe('US-63.3 approved, accessible, correctable recognition', () => {
  let store: AcceptanceStore;
  let service: RecognitionAwardsService;

  beforeEach(() => {
    store = new AcceptanceStore();
    store.definitions = [
      {
        id: DEFINITION,
        createdBy: CREATOR,
        approvedBy: APPROVER,
        altText: 'Gold badge with an open book',
        consentRef: 'consent-2026-term1',
        effectiveFrom: new Date('2026-11-01T00:00:00Z'),
        effectiveTo: null,
        criteriaKind: 'milestone',
      },
      {
        id: RANKED_DEFINITION,
        createdBy: CREATOR,
        approvedBy: APPROVER,
        altText: 'Top of the class',
        consentRef: 'consent-2026-term1',
        effectiveFrom: new Date('2026-11-01T00:00:00Z'),
        effectiveTo: null,
        criteriaKind: 'leaderboard',
      },
    ];
    service = new RecognitionAwardsService(store);
  });

  it('US-63.3 denies a badge awarded through the legacy is_public flag until an approved definition exists', async () => {
    store.definitions = [];
    const legacy: PublishAwardInput & { isPublic: boolean } = {
      intentId: 'a0000000-0000-4000-8000-000000000001',
      definitionId: DEFINITION,
      studentId: STUDENT,
      isPublic: true,
    };
    await expect(
      service.publishAward(SCOPE, TEACHER, legacy, NOW),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(store.awards).toHaveLength(0);
    expect(store.audience).toHaveLength(0);
  });

  it('US-63.3 publishes the approved award, then a correction keeps the prior award and its audience history', async () => {
    const first = await service.publishAward(
      SCOPE,
      TEACHER,
      {
        intentId: 'a0000000-0000-4000-8000-000000000002',
        definitionId: DEFINITION,
        studentId: STUDENT,
      },
      NOW,
    );
    expect(first.version).toBe(1);

    const corrected = await service.correctAward(
      SCOPE,
      TEACHER,
      first.awardId,
      {
        intentId: 'a0000000-0000-4000-8000-000000000003',
        reason: 'wrong book count',
      },
      new Date('2026-11-11T09:00:00Z'),
    );
    expect(corrected.version).toBe(2);

    const prior = store.awards.find((a) => a.id === first.awardId);
    expect(prior?.state).toBe('PUBLISHED');
    expect(prior?.versionNo).toBe(1);
    expect(store.awards).toHaveLength(2);
    expect(store.audience.map((row) => row.awardId)).toEqual(
      expect.arrayContaining([first.awardId, corrected.awardId]),
    );
  });

  it('US-63.3 denies a leaderboard-style recognition even with approval and consent', async () => {
    await expect(
      service.publishAward(
        SCOPE,
        TEACHER,
        {
          intentId: 'a0000000-0000-4000-8000-000000000004',
          definitionId: RANKED_DEFINITION,
          studentId: STUDENT,
        },
        NOW,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(store.awards).toHaveLength(0);
  });

  it('US-63.3 denies publication with stale consent for the audience', async () => {
    store.consent = false;
    await expect(
      service.publishAward(
        SCOPE,
        TEACHER,
        {
          intentId: 'a0000000-0000-4000-8000-000000000005',
          definitionId: DEFINITION,
          studentId: STUDENT,
        },
        NOW,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(store.awards).toHaveLength(0);
  });
});
