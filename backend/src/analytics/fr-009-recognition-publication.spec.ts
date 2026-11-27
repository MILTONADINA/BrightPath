import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  PublishAwardInput,
  RecognitionAwardRow,
  RecognitionDefinitionFacts,
  RecognitionDefinitionRow,
  RecognitionScope,
  RecognitionStore,
  evaluateRecognitionPublication,
} from './lms-analytics-recognition.helper';
import { RecognitionAwardsService } from './recognition-awards.service';

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const STUDENT = '80000000-0000-4000-8000-000000000001';
const CREATOR = '40000000-0000-4000-8000-000000000001';
const APPROVER = '40000000-0000-4000-8000-000000000002';
const TEACHER = '40000000-0000-4000-8000-000000000003';
const DEFINITION = '90000000-0000-4000-8000-000000000001';
const SCOPE: RecognitionScope = { tenantId: TENANT, organizationId: ORG };
const NOW = new Date('2026-11-10T09:00:00Z');

function facts(
  overrides: Partial<RecognitionDefinitionFacts> = {},
): RecognitionDefinitionFacts {
  return {
    approvedBy: APPROVER,
    altText: 'Gold badge with an open book',
    effectiveFrom: new Date('2026-11-01T00:00:00Z'),
    effectiveTo: null,
    criteriaKind: 'milestone',
    ...overrides,
  };
}

describe('FR-009 recognition publication rule', () => {
  it('FR-009 publishes only with an approved, current, accessible definition and current consent', () => {
    expect(
      evaluateRecognitionPublication({
        definition: facts(),
        awardingActorId: TEACHER,
        consentCurrent: true,
        now: NOW,
      }),
    ).toEqual({ allowed: true });
  });

  it('FR-009 denies an unapproved definition', () => {
    expect(
      evaluateRecognitionPublication({
        definition: facts({ approvedBy: null }),
        awardingActorId: TEACHER,
        consentCurrent: true,
        now: NOW,
      }),
    ).toEqual({ allowed: false, code: 'DEFINITION_NOT_APPROVED' });
  });

  it('FR-009 denies a missing definition', () => {
    expect(
      evaluateRecognitionPublication({
        definition: null,
        awardingActorId: TEACHER,
        consentCurrent: true,
        now: NOW,
      }),
    ).toEqual({ allowed: false, code: 'DEFINITION_NOT_APPROVED' });
  });

  it('FR-009 denies an expired definition and one not yet in force', () => {
    const expired = facts({
      effectiveTo: new Date('2026-11-09T00:00:00Z'),
    });
    const notYet = facts({ effectiveFrom: new Date('2026-12-01T00:00:00Z') });
    for (const definition of [expired, notYet]) {
      expect(
        evaluateRecognitionPublication({
          definition,
          awardingActorId: TEACHER,
          consentCurrent: true,
          now: NOW,
        }),
      ).toEqual({ allowed: false, code: 'DEFINITION_NOT_APPROVED' });
    }
  });

  it('FR-009 denies a definition with blank alt text', () => {
    expect(
      evaluateRecognitionPublication({
        definition: facts({ altText: '  ' }),
        awardingActorId: TEACHER,
        consentCurrent: true,
        now: NOW,
      }),
    ).toEqual({ allowed: false, code: 'DEFINITION_NOT_APPROVED' });
  });

  it('FR-009 denies ranking criteria (leaderboard, streak, ordinal) before consent is checked', () => {
    for (const criteriaKind of [
      'leaderboard',
      'rank',
      'ordinal',
      'streak',
      'points_rank',
    ]) {
      expect(
        evaluateRecognitionPublication({
          definition: facts({ criteriaKind }),
          awardingActorId: TEACHER,
          consentCurrent: true,
          now: NOW,
        }),
      ).toEqual({ allowed: false, code: 'RANKING_FORBIDDEN' });
    }
  });

  it('FR-009 denies stale consent for the audience', () => {
    expect(
      evaluateRecognitionPublication({
        definition: facts(),
        awardingActorId: TEACHER,
        consentCurrent: false,
        now: NOW,
      }),
    ).toEqual({ allowed: false, code: 'CONSENT_STALE' });
  });
});

class FakeStore implements RecognitionStore {
  definitions: RecognitionDefinitionRow[] = [];
  awards: RecognitionAwardRow[] = [];
  consent = false;

  async findDefinition(_s: RecognitionScope, id: string) {
    return this.definitions.find((d) => d.id === id) ?? null;
  }
  async findAwardByIntent(_s: RecognitionScope, intentId: string) {
    return this.awards.find((a) => a.intentId === intentId) ?? null;
  }
  async findAward(_s: RecognitionScope, awardId: string) {
    return this.awards.find((a) => a.id === awardId) ?? null;
  }
  async findLatestAward() {
    return null;
  }
  async isConsentCurrent() {
    return this.consent;
  }
  async insertAwardVersion(_s: RecognitionScope, row: RecognitionAwardRow) {
    this.awards.push(row);
  }
}

describe('FR-009 recognition publication through the awards service', () => {
  let store: FakeStore;
  let service: RecognitionAwardsService;

  beforeEach(() => {
    store = new FakeStore();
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
    ];
    service = new RecognitionAwardsService(store);
  });

  it('FR-009 ignores a legacy is_public flag: no approved definition means no award', async () => {
    store.definitions[0] = { ...store.definitions[0], approvedBy: null };
    const legacyInput: PublishAwardInput & { isPublic: boolean } = {
      intentId: '11111111-1111-4111-8111-111111111111',
      definitionId: DEFINITION,
      studentId: STUDENT,
      isPublic: true,
    };
    await expect(
      service.publishAward(SCOPE, TEACHER, legacyInput, NOW),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(store.awards).toHaveLength(0);
  });

  it('FR-009 publishes once with an approved definition and current consent', async () => {
    store.consent = true;
    const result = await service.publishAward(
      SCOPE,
      TEACHER,
      {
        intentId: '22222222-2222-4222-8222-222222222222',
        definitionId: DEFINITION,
        studentId: STUDENT,
      },
      NOW,
    );
    expect(result.version).toBe(1);
    expect(store.awards).toHaveLength(1);
  });

  it('FR-009 denies publication with stale consent as a conflict', async () => {
    store.consent = false;
    await expect(
      service.publishAward(
        SCOPE,
        TEACHER,
        {
          intentId: '33333333-3333-4333-8333-333333333333',
          definitionId: DEFINITION,
          studentId: STUDENT,
        },
        NOW,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(store.awards).toHaveLength(0);
  });
});
