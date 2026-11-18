import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  AwardRef,
  CorrectAwardInput,
  PublishAwardInput,
  RECOGNITION_STORE,
  RecognitionAwardRow,
  RecognitionScope,
  RecognitionStore,
  denial,
  evaluateRecognitionPublication,
  isIntentRace,
} from './lms-analytics-recognition.helper';

@Injectable()
export class RecognitionAwardsService {
  constructor(
    @Inject(RECOGNITION_STORE) private readonly store: RecognitionStore,
  ) {}

  /**
   * Awards a learner under an approved definition (FR-009). The legacy
   * `is_public` flag is not an input; the policy helper decides publication.
   * Retries with the same intent return the same award (idempotent).
   */
  async publishAward(
    scope: RecognitionScope,
    actorId: string,
    input: PublishAwardInput,
    now: Date,
  ): Promise<AwardRef> {
    const existing = await this.store.findAwardByIntent(scope, input.intentId);
    if (existing)
      return this.sameIntentOrConflict(
        existing,
        input.definitionId,
        input.studentId,
      );

    const definition = await this.store.findDefinition(
      scope,
      input.definitionId,
    );
    const consentCurrent = definition
      ? await this.store.isConsentCurrent(
          scope,
          input.studentId,
          definition.consentRef,
        )
      : false;
    const decision = evaluateRecognitionPublication({
      definition,
      awardingActorId: actorId,
      consentCurrent,
      now,
    });
    if (!decision.allowed) throw denial(decision.code);

    const row: RecognitionAwardRow = {
      id: randomUUID(),
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      definitionId: input.definitionId,
      studentId: input.studentId,
      versionNo: 1,
      supersedesId: null,
      intentId: input.intentId,
      state: 'PUBLISHED',
      createdBy: actorId,
    };
    try {
      await this.store.insertAwardVersion(scope, row, now, 'award published');
    } catch (error) {
      if (!isIntentRace(error)) throw error;
      const raced = await this.store.findAwardByIntent(scope, input.intentId);
      if (!raced) throw error;
      return this.sameIntentOrConflict(
        raced,
        input.definitionId,
        input.studentId,
      );
    }
    return { awardId: row.id, version: row.versionNo };
  }

  /**
   * Appends a corrected version (FR-010). The prior award and its audience
   * history are never changed; the correction is a new row that supersedes the
   * latest version of the same learner and definition.
   */
  async correctAward(
    scope: RecognitionScope,
    actorId: string,
    awardId: string,
    input: CorrectAwardInput,
    now: Date,
  ): Promise<AwardRef> {
    const replay = await this.store.findAwardByIntent(scope, input.intentId);
    if (replay) {
      if (replay.supersedesId === awardId)
        return { awardId: replay.id, version: replay.versionNo };
      throw new ConflictException({ code: 'INTENT_REUSED' });
    }
    const prior = await this.store.findAward(scope, awardId);
    if (!prior)
      throw new NotFoundException({ code: 'RECOGNITION_AWARD_NOT_FOUND' });
    const latest = await this.store.findLatestAward(
      scope,
      prior.studentId,
      prior.definitionId,
    );
    if (!latest || latest.id !== prior.id) {
      throw new ConflictException({ code: 'AWARD_VERSION_STALE' });
    }
    const row: RecognitionAwardRow = {
      id: randomUUID(),
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      definitionId: prior.definitionId,
      studentId: prior.studentId,
      versionNo: prior.versionNo + 1,
      supersedesId: prior.id,
      intentId: input.intentId,
      state: 'CORRECTED',
      createdBy: actorId,
    };
    await this.store.insertAwardVersion(scope, row, now, input.reason);
    return { awardId: row.id, version: row.versionNo };
  }

  private sameIntentOrConflict(
    existing: RecognitionAwardRow,
    definitionId: string,
    studentId: string,
  ): AwardRef {
    if (
      existing.definitionId !== definitionId ||
      existing.studentId !== studentId
    ) {
      throw new ConflictException({ code: 'INTENT_REUSED' });
    }
    return { awardId: existing.id, version: existing.versionNo };
  }
}
