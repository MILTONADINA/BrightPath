import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  RecognitionAwardRow,
  RecognitionDefinitionRow,
  RecognitionScope,
  RecognitionStore,
} from './lms-analytics-recognition.helper';
import { RecognitionAwardsService } from './recognition-awards.service';

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const ORG = '70000000-0000-4000-8000-000000000001';
const STUDENT = '80000000-0000-4000-8000-000000000001';
const APPROVER = '40000000-0000-4000-8000-000000000002';
const AWARDER = '40000000-0000-4000-8000-000000000001';
const DEFINITION = 'd0000000-0000-4000-8000-000000000001';
const SCOPE: RecognitionScope = { tenantId: TENANT, organizationId: ORG };
const NOW = new Date('2026-11-10T09:00:00Z');

interface AudienceRecord {
  awardId: string;
  permittedFrom: Date;
  reason: string;
}

/**
 * Append-only in-memory store. It records each award row and its audience row,
 * and it never updates or removes a row. It applies the tenant and leaf
 * predicate on every read, as the Prisma store must.
 */
class AppendOnlyStore implements RecognitionStore {
  readonly awards: RecognitionAwardRow[] = [];
  readonly audience: AudienceRecord[] = [];
  consentCurrent = true;

  private inScope(
    scope: RecognitionScope,
    row: { tenantId: string; organizationId: string },
  ) {
    return (
      row.tenantId === scope.tenantId &&
      row.organizationId === scope.organizationId
    );
  }

  async findDefinition(
    _scope: RecognitionScope,
    _definitionId: string,
  ): Promise<RecognitionDefinitionRow | null> {
    return {
      id: DEFINITION,
      createdBy: AWARDER,
      approvedBy: APPROVER,
      altText: 'Completed three reading tasks on time',
      consentRef: 'consent-1',
      effectiveFrom: new Date('2026-11-01T00:00:00Z'),
      effectiveTo: null,
      criteriaKind: 'completion',
    };
  }

  async findAwardByIntent(scope: RecognitionScope, intentId: string) {
    return (
      this.awards.find(
        (a) => a.intentId === intentId && this.inScope(scope, a),
      ) ?? null
    );
  }

  async findAward(scope: RecognitionScope, awardId: string) {
    return (
      this.awards.find((a) => a.id === awardId && this.inScope(scope, a)) ??
      null
    );
  }

  async findLatestAward(
    scope: RecognitionScope,
    studentId: string,
    definitionId: string,
  ) {
    const versions = this.awards
      .filter(
        (a) =>
          a.studentId === studentId &&
          a.definitionId === definitionId &&
          this.inScope(scope, a),
      )
      .sort((x, y) => y.versionNo - x.versionNo);
    return versions[0] ?? null;
  }

  async isConsentCurrent() {
    return this.consentCurrent;
  }

  async insertAwardVersion(
    _scope: RecognitionScope,
    row: RecognitionAwardRow,
    permittedFrom: Date,
    auditReason: string,
  ) {
    if (
      this.awards.some(
        (a) => a.tenantId === row.tenantId && a.intentId === row.intentId,
      )
    ) {
      throw new Error('INTENT_ALREADY_RECORDED');
    }
    this.awards.push({ ...row });
    this.audience.push({ awardId: row.id, permittedFrom, reason: auditReason });
  }
}

async function publishedAward(store: AppendOnlyStore) {
  const service = new RecognitionAwardsService(store);
  return service.publishAward(
    SCOPE,
    AWARDER,
    {
      intentId: 'intent-publish',
      definitionId: DEFINITION,
      studentId: STUDENT,
    },
    NOW,
  );
}

/**
 * FR-010 (feature 63): correction appends a new award version and keeps the
 * prior award and the audience history; nothing is erased.
 */
describe('FR-010 append-only award corrections', () => {
  it('appends version 2 and keeps version 1 and its audience row unchanged', async () => {
    const store = new AppendOnlyStore();
    const first = await publishedAward(store);
    const priorBefore = { ...store.awards[0] };
    const service = new RecognitionAwardsService(store);

    const corrected = await service.correctAward(
      SCOPE,
      AWARDER,
      first.awardId,
      { intentId: 'intent-correct-1', reason: 'name spelled wrong' },
      NOW,
    );

    expect(corrected.version).toBe(2);
    expect(store.awards).toHaveLength(2);
    expect(store.awards[0]).toEqual(priorBefore);
    expect(store.awards[1]).toMatchObject({
      versionNo: 2,
      supersedesId: first.awardId,
      state: 'CORRECTED',
    });
    expect(store.audience.map((row) => row.awardId)).toEqual([
      first.awardId,
      corrected.awardId,
    ]);
    expect(store.audience[1].reason).toBe('name spelled wrong');
  });

  it('retries a correction with the same intent without a second version', async () => {
    const store = new AppendOnlyStore();
    const first = await publishedAward(store);
    const service = new RecognitionAwardsService(store);
    const input = { intentId: 'intent-correct-2', reason: 'typo' };

    const once = await service.correctAward(
      SCOPE,
      AWARDER,
      first.awardId,
      input,
      NOW,
    );
    const again = await service.correctAward(
      SCOPE,
      AWARDER,
      first.awardId,
      input,
      NOW,
    );

    expect(again).toEqual(once);
    expect(store.awards).toHaveLength(2);
    expect(store.audience).toHaveLength(2);
  });

  it('refuses to correct an award outside the tenant and leaf scope', async () => {
    const store = new AppendOnlyStore();
    const first = await publishedAward(store);
    const service = new RecognitionAwardsService(store);

    await expect(
      service.correctAward(
        { tenantId: OTHER_TENANT, organizationId: ORG },
        AWARDER,
        first.awardId,
        { intentId: 'intent-cross', reason: 'cross tenant' },
        NOW,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.awards).toHaveLength(1);
  });

  it('keeps every prior version when a second correction chains off the first', async () => {
    const store = new AppendOnlyStore();
    const first = await publishedAward(store);
    const service = new RecognitionAwardsService(store);
    const second = await service.correctAward(
      SCOPE,
      AWARDER,
      first.awardId,
      { intentId: 'intent-correct-3', reason: 'first fix' },
      NOW,
    );

    const third = await service.correctAward(
      SCOPE,
      AWARDER,
      second.awardId,
      { intentId: 'intent-correct-4', reason: 'second fix' },
      NOW,
    );

    expect(third.version).toBe(3);
    expect(store.awards.map((a) => a.versionNo)).toEqual([1, 2, 3]);
    expect(store.audience).toHaveLength(3);
  });

  it('refuses a correction against a superseded version as stale', async () => {
    const store = new AppendOnlyStore();
    const first = await publishedAward(store);
    const service = new RecognitionAwardsService(store);
    await service.correctAward(
      SCOPE,
      AWARDER,
      first.awardId,
      { intentId: 'intent-correct-5', reason: 'first fix' },
      NOW,
    );

    await expect(
      service.correctAward(
        SCOPE,
        AWARDER,
        first.awardId,
        { intentId: 'intent-correct-6', reason: 'stale' },
        NOW,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
