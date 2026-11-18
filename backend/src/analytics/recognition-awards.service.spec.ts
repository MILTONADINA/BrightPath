import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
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
const TEACHER = '40000000-0000-4000-8000-000000000001';
const APPROVER = '40000000-0000-4000-8000-000000000002';
const SCOPE: RecognitionScope = { tenantId: TENANT, organizationId: ORG };
const NOW = new Date('2026-11-10T09:00:00Z');

/** In-memory store that applies the tenant and leaf predicate on every lookup. */
class FakeRecognitionStore implements RecognitionStore {
  definitions: Array<
    RecognitionDefinitionRow & { tenantId: string; organizationId: string }
  > = [];
  awards: RecognitionAwardRow[] = [];
  audience: Array<{ awardId: string; permittedFrom: Date; reason: string }> =
    [];
  consent = new Set<string>();

  private inScope(
    scope: RecognitionScope,
    row: { tenantId: string; organizationId: string },
  ) {
    return (
      row.tenantId === scope.tenantId &&
      row.organizationId === scope.organizationId
    );
  }

  async findDefinition(scope: RecognitionScope, definitionId: string) {
    const found = this.definitions.find(
      (d) => d.id === definitionId && this.inScope(scope, d),
    );
    return found ? { ...found } : null;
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

  async isConsentCurrent(
    _scope: RecognitionScope,
    studentId: string,
    consentRef: string,
  ) {
    return this.consent.has(`${studentId}:${consentRef}`);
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

function approvedDefinition(
  store: FakeRecognitionStore,
  overrides: Partial<
    RecognitionDefinitionRow & { tenantId: string; organizationId: string }
  > = {},
) {
  const definition = {
    id: 'd0000000-0000-4000-8000-000000000001',
    createdBy: TEACHER,
    approvedBy: APPROVER,
    altText: 'Completed three reading tasks on time',
    consentRef: 'consent-1',
    effectiveFrom: new Date('2026-11-01T00:00:00Z'),
    effectiveTo: null,
    criteriaKind: 'completion',
    tenantId: TENANT,
    organizationId: ORG,
    ...overrides,
  };
  store.definitions.push(definition);
  return definition;
}

describe('recognition awards service', () => {
  it('BP-BLUEPRINT-0671-001 BP-BLUEPRINT-0671-AC-001: Recognition needs an approved accessible definition and is correctable', async () => {
    const store = new FakeRecognitionStore();
    const service = new RecognitionAwardsService(store);
    const definition = approvedDefinition(store);
    store.consent.add(`${STUDENT}:consent-1`);

    // FR-008: a legacy is_public flag with no approved definition cannot publish.
    await expect(
      service.publishAward(
        SCOPE,
        TEACHER,
        {
          intentId: 'i-legacy',
          definitionId: 'missing-definition',
          studentId: STUDENT,
        },
        NOW,
      ),
    ).rejects.toMatchObject({ response: { code: 'DEFINITION_NOT_APPROVED' } });

    // FR-009: the approved definition with current consent publishes version 1.
    const first = await service.publishAward(
      SCOPE,
      TEACHER,
      {
        intentId: 'i-award-1',
        definitionId: definition.id,
        studentId: STUDENT,
      },
      NOW,
    );
    expect(first.version).toBe(1);

    // Idempotency: a retry with the same intent returns the same award.
    const retry = await service.publishAward(
      SCOPE,
      TEACHER,
      {
        intentId: 'i-award-1',
        definitionId: definition.id,
        studentId: STUDENT,
      },
      NOW,
    );
    expect(retry).toEqual(first);
    expect(store.awards).toHaveLength(1);

    // FR-010: a correction appends version 2 and keeps the prior award and its audience.
    const corrected = await service.correctAward(
      SCOPE,
      TEACHER,
      first.awardId,
      {
        intentId: 'i-correct-1',
        reason: 'wrong date on the criterion',
      },
      NOW,
    );
    expect(corrected.version).toBe(2);
    expect(store.awards).toHaveLength(2);
    expect(store.awards[0]).toMatchObject({
      id: first.awardId,
      versionNo: 1,
      state: 'PUBLISHED',
    });
    expect(store.audience.map((a) => a.awardId)).toEqual([
      first.awardId,
      corrected.awardId,
    ]);

    // FR-009: stale consent denies publication with the typed code and writes nothing.
    store.consent.clear();
    await expect(
      service.publishAward(
        SCOPE,
        TEACHER,
        {
          intentId: 'i-award-2',
          definitionId: definition.id,
          studentId: STUDENT,
        },
        NOW,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(store.awards).toHaveLength(2);
  });

  it('FR-009: publication is denied across tenant and school scope', async () => {
    const store = new FakeRecognitionStore();
    const service = new RecognitionAwardsService(store);
    const definition = approvedDefinition(store, { tenantId: OTHER_TENANT });
    store.consent.add(`${STUDENT}:consent-1`);
    await expect(
      service.publishAward(
        SCOPE,
        TEACHER,
        {
          intentId: 'i-cross',
          definitionId: definition.id,
          studentId: STUDENT,
        },
        NOW,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('FR-009: a definition approved by the awarding actor is refused (separation of duties)', async () => {
    const store = new FakeRecognitionStore();
    const service = new RecognitionAwardsService(store);
    const definition = approvedDefinition(store, { approvedBy: TEACHER });
    store.consent.add(`${STUDENT}:consent-1`);
    await expect(
      service.publishAward(
        SCOPE,
        TEACHER,
        {
          intentId: 'i-self',
          definitionId: definition.id,
          studentId: STUDENT,
        },
        NOW,
      ),
    ).rejects.toMatchObject({ response: { code: 'DEFINITION_NOT_APPROVED' } });
  });

  it('FR-009: a racing retry of the same intent returns the award that won', async () => {
    const store = new FakeRecognitionStore();
    const service = new RecognitionAwardsService(store);
    const definition = approvedDefinition(store);
    store.consent.add(`${STUDENT}:consent-1`);
    const winner: RecognitionAwardRow = {
      id: 'a0000000-0000-4000-8000-000000000009',
      tenantId: TENANT,
      organizationId: ORG,
      definitionId: definition.id,
      studentId: STUDENT,
      versionNo: 1,
      supersedesId: null,
      intentId: 'i-race',
      state: 'PUBLISHED',
      createdBy: TEACHER,
    };
    // The first lookup misses; the insert finds the winner already recorded.
    const realFind = store.findAwardByIntent.bind(store);
    let calls = 0;
    store.findAwardByIntent = async (scope, intentId) => {
      calls += 1;
      return calls === 1 ? null : realFind(scope, intentId);
    };
    store.awards.push(winner);
    const result = await service.publishAward(
      SCOPE,
      TEACHER,
      {
        intentId: 'i-race',
        definitionId: definition.id,
        studentId: STUDENT,
      },
      NOW,
    );
    expect(result).toEqual({ awardId: winner.id, version: 1 });
  });

  it('FR-010: a correction against a superseded version is refused as stale', async () => {
    const store = new FakeRecognitionStore();
    const service = new RecognitionAwardsService(store);
    const definition = approvedDefinition(store);
    store.consent.add(`${STUDENT}:consent-1`);
    const first = await service.publishAward(
      SCOPE,
      TEACHER,
      {
        intentId: 'i-a',
        definitionId: definition.id,
        studentId: STUDENT,
      },
      NOW,
    );
    await service.correctAward(
      SCOPE,
      TEACHER,
      first.awardId,
      { intentId: 'i-b', reason: 'fix' },
      NOW,
    );
    await expect(
      service.correctAward(
        SCOPE,
        TEACHER,
        first.awardId,
        { intentId: 'i-c', reason: 'again' },
        NOW,
      ),
    ).rejects.toMatchObject({ response: { code: 'AWARD_VERSION_STALE' } });
  });
});
