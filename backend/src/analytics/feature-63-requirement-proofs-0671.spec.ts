import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  RecognitionAwardRow,
  RecognitionDefinitionRow,
  RecognitionScope,
  RecognitionStore,
} from './lms-analytics-recognition.helper';
import { RecognitionAwardsService } from './recognition-awards.service';
import { RecognitionDefinitionsController } from './recognition-definitions.controller';
import {
  RecognitionDefinitionRecord,
  RecognitionDefinitionStore,
  RecognitionDefinitionsService,
} from './recognition-definitions.service';
import { RecognitionDefinitionDraft } from './recognition-definition.helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const STUDENT = '80000000-0000-4000-8000-000000000001';
const AUTHOR = '40000000-0000-4000-8000-000000000001';
const APPROVER = '40000000-0000-4000-8000-000000000002';
const TEACHER = '40000000-0000-4000-8000-000000000003';
const SCOPE: RecognitionScope = { tenantId: TENANT, organizationId: ORG };
const NOW = new Date('2026-11-10T09:00:00Z');

/** One in-memory DB boundary shared by the definition and award services. */
class RecognitionDb implements RecognitionStore, RecognitionDefinitionStore {
  definitions: Array<RecognitionDefinitionRecord> = [];
  awards: RecognitionAwardRow[] = [];
  audience: Array<{ awardId: string; reason: string }> = [];
  consentCurrent = true;

  async insertDefinition(
    _s: RecognitionScope,
    id: string,
    draft: RecognitionDefinitionDraft,
  ) {
    this.definitions.push({
      id,
      createdBy: draft.createdBy,
      approvedBy: null,
      effectiveFrom: draft.effectiveFrom,
      effectiveTo: draft.effectiveTo,
      criteriaKind: draft.criteriaKind,
      altText: draft.altText,
      consentRef: draft.consentRef,
    });
  }
  async findDefinition(
    _s: RecognitionScope,
    id: string,
  ): Promise<RecognitionDefinitionRow | null> {
    const row = this.definitions.find((d) => d.id === id);
    return row ? { ...row } : null;
  }
  async approveDefinition(_s: RecognitionScope, id: string, approver: string) {
    const row = this.definitions.find((d) => d.id === id);
    if (!row || row.approvedBy !== null) return false;
    row.approvedBy = approver;
    return true;
  }
  async findAwardByIntent(_s: RecognitionScope, intent: string) {
    return this.awards.find((a) => a.intentId === intent) ?? null;
  }
  async findAward(_s: RecognitionScope, id: string) {
    return this.awards.find((a) => a.id === id) ?? null;
  }
  async findLatestAward(_s: RecognitionScope, student: string, def: string) {
    return (
      this.awards
        .filter((a) => a.studentId === student && a.definitionId === def)
        .sort((x, y) => y.versionNo - x.versionNo)[0] ?? null
    );
  }
  async isConsentCurrent() {
    return this.consentCurrent;
  }
  async insertAwardVersion(
    _s: RecognitionScope,
    row: RecognitionAwardRow,
    _permittedFrom: Date,
    reason: string,
  ) {
    this.awards.push({ ...row });
    this.audience.push({ awardId: row.id, reason });
  }
}

const BODY = {
  code: 'reading-champion',
  criteria: { minimumBooks: 5 },
  criteriaKind: 'milestone',
  audience: 'learner_and_authorised_staff',
  altText: 'Gold badge with an open book',
  correctionRule: 'corrections append a new version',
  consentRef: 'consent-2026-term1',
  effectiveFrom: new Date('2026-11-01T00:00:00Z'),
  effectiveTo: null,
};

function awardInput(definitionId: string, intent: string) {
  return { intentId: intent, definitionId, studentId: STUDENT };
}

async function approvedDefinition(db: RecognitionDb, over = {}) {
  const definitions = new RecognitionDefinitionsService(db);
  const { definitionId } = await definitions.createDefinition(SCOPE, AUTHOR, {
    ...BODY,
    ...over,
  });
  await definitions.approveDefinition(SCOPE, APPROVER, definitionId, NOW);
  return definitionId;
}

describe('feature 63 requirement BP-BLUEPRINT-0671-001', () => {
  it('BP-BLUEPRINT-0671-001 FR-008: a badge exists only as a separately approved accessible definition; is_public never activates it and approval needs a different actor', async () => {
    const db = new RecognitionDb();
    const definitions = new RecognitionDefinitionsService(db);
    const controller = new RecognitionDefinitionsController(definitions);
    const req = (body: Record<string, unknown>) =>
      ({
        user: { sub: AUTHOR, tenant_id: TENANT },
        capabilityGrants: {
          'recognition.definition.author': {
            tenantWide: false,
            organizationIds: [ORG],
          },
        },
        body,
      }) as never;

    // A mutable publication flag in the body is refused and nothing is written.
    await expect(
      controller.createDefinition(
        BODY as never,
        req({ ...BODY, is_public: true }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      controller.createDefinition(
        BODY as never,
        req({ ...BODY, Optional: true }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(db.definitions).toHaveLength(0);

    // A clean body creates an UNAPPROVED definition: it cannot publish anything yet.
    const created = await controller.createDefinition(
      BODY as never,
      req({ ...BODY }),
    );
    expect(db.definitions[0]).toMatchObject({
      createdBy: AUTHOR,
      approvedBy: null,
      altText: BODY.altText,
    });
    const awards = new RecognitionAwardsService(db);
    await expect(
      awards.publishAward(
        SCOPE,
        TEACHER,
        awardInput(created.definitionId, 'intent-before-approval'),
        NOW,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(db.awards).toHaveLength(0);

    // Accessibility, correction rule and consent contract are mandatory.
    for (const field of ['altText', 'correctionRule', 'consentRef']) {
      await expect(
        definitions.createDefinition(SCOPE, AUTHOR, { ...BODY, [field]: ' ' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    await expect(
      definitions.createDefinition(SCOPE, AUTHOR, {
        ...BODY,
        audience: 'public',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    // Separation of duties: the author cannot approve; a second actor can, once.
    await expect(
      definitions.approveDefinition(SCOPE, AUTHOR, created.definitionId, NOW),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await definitions.approveDefinition(
      SCOPE,
      APPROVER,
      created.definitionId,
      NOW,
    );
    await expect(
      definitions.approveDefinition(SCOPE, APPROVER, created.definitionId, NOW),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      awards.publishAward(
        SCOPE,
        TEACHER,
        awardInput(created.definitionId, 'intent-after-approval'),
        NOW,
      ),
    ).resolves.toMatchObject({ version: 1 });
  });

  it('BP-BLUEPRINT-0671-001 FR-009: publication needs a current approved definition and current consent; a ranking rule, stale consent, an expired or unapproved rule deny it', async () => {
    const db = new RecognitionDb();
    const awards = new RecognitionAwardsService(db);
    const good = await approvedDefinition(db);

    // Current approved definition plus current consent publishes once (idempotent retry).
    const first = await awards.publishAward(
      SCOPE,
      TEACHER,
      awardInput(good, 'intent-1'),
      NOW,
    );
    await expect(
      awards.publishAward(SCOPE, TEACHER, awardInput(good, 'intent-1'), NOW),
    ).resolves.toEqual(first);
    expect(db.awards).toHaveLength(1);

    // Stale consent denies publication as a conflict and writes nothing.
    db.consentCurrent = false;
    await expect(
      awards.publishAward(SCOPE, TEACHER, awardInput(good, 'intent-2'), NOW),
    ).rejects.toBeInstanceOf(ConflictException);
    db.consentCurrent = true;

    // A manipulative ranking rule cannot even be authored ...
    const definitions = new RecognitionDefinitionsService(db);
    for (const criteriaKind of ['leaderboard', 'streak', 'rank']) {
      await expect(
        definitions.createDefinition(SCOPE, AUTHOR, { ...BODY, criteriaKind }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    // ... and a ranking row that pre-dates the rule is still denied at publication,
    // even when approved and consented.
    db.definitions.push({
      id: 'e0000000-0000-4000-8000-000000000001',
      createdBy: AUTHOR,
      approvedBy: APPROVER,
      effectiveFrom: new Date('2026-11-01T00:00:00Z'),
      effectiveTo: null,
      criteriaKind: 'leaderboard',
      altText: 'Top of the class',
      consentRef: 'consent-2026-term1',
    });
    await expect(
      awards.publishAward(
        SCOPE,
        TEACHER,
        awardInput('e0000000-0000-4000-8000-000000000001', 'intent-ranking'),
        NOW,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);

    // An expired window and an unapproved definition deny publication.
    const expired = await approvedDefinition(db, {
      effectiveFrom: new Date('2026-09-01T00:00:00Z'),
      effectiveTo: new Date('2026-11-01T00:00:00Z'),
    });
    await expect(
      awards.publishAward(
        SCOPE,
        TEACHER,
        awardInput(expired, 'intent-old'),
        NOW,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    const draftOnly = (
      await new RecognitionDefinitionsService(db).createDefinition(
        SCOPE,
        AUTHOR,
        BODY,
      )
    ).definitionId;
    await expect(
      awards.publishAward(
        SCOPE,
        TEACHER,
        awardInput(draftOnly, 'intent-draft'),
        NOW,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    // Only the first award was ever written.
    expect(db.awards).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0671-001 FR-010: a correction appends a new award version and keeps the prior award and its audience history; a stale or cross-scope correction writes nothing', async () => {
    const db = new RecognitionDb();
    const awards = new RecognitionAwardsService(db);
    const definitionId = await approvedDefinition(db);
    const first = await awards.publishAward(
      SCOPE,
      TEACHER,
      awardInput(definitionId, 'intent-publish'),
      NOW,
    );
    const priorSnapshot = { ...db.awards[0] };

    const second = await awards.correctAward(
      SCOPE,
      TEACHER,
      first.awardId,
      { intentId: 'intent-fix-1', reason: 'name spelled wrong' },
      NOW,
    );
    expect(second.version).toBe(2);
    expect(db.awards).toHaveLength(2);
    // The prior award row is untouched and the correction points back at it.
    expect(db.awards[0]).toEqual(priorSnapshot);
    expect(db.awards[1]).toMatchObject({
      versionNo: 2,
      supersedesId: first.awardId,
      state: 'CORRECTED',
    });
    // Audience history keeps one row per version, including the original.
    expect(db.audience.map((a) => a.awardId)).toEqual([
      first.awardId,
      second.awardId,
    ]);
    expect(db.audience[1].reason).toBe('name spelled wrong');

    // A retry of the same correction is idempotent.
    await expect(
      awards.correctAward(
        SCOPE,
        TEACHER,
        first.awardId,
        { intentId: 'intent-fix-1', reason: 'name spelled wrong' },
        NOW,
      ),
    ).resolves.toEqual(second);
    expect(db.awards).toHaveLength(2);

    // Correcting the superseded version is stale; nothing is added or erased.
    await expect(
      awards.correctAward(
        SCOPE,
        TEACHER,
        first.awardId,
        { intentId: 'intent-fix-2', reason: 'late' },
        NOW,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      awards.correctAward(
        SCOPE,
        TEACHER,
        'ffffffff-ffff-4fff-8fff-ffffffffffff',
        { intentId: 'intent-fix-3', reason: 'missing' },
        NOW,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.awards).toHaveLength(2);
    expect(db.audience).toHaveLength(2);
  });
});
