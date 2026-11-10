import { Inject, Injectable } from '@nestjs/common';
import {
  decodeAudienceCursor,
  encodeAudienceCursor,
} from './recognition-audience-cursor.helper';

export interface RecognitionAudienceScope {
  tenantId: string;
  organizationId: string;
}

export interface AudienceAwardRow {
  awardId: string;
  definitionId: string;
  altText: string | null;
  versionNo: number;
  supersedesId: string | null;
}

/**
 * Persistence port for the audience read. Every method predicates tenant_id and
 * organization_id. `listVisibleAwards` must exclude any award that has a
 * reconciled withdrawal row in recognition_audience_history (FR-010: the award
 * and its history stay, the audience view does not).
 */
export interface RecognitionAudienceStore {
  /** Returns up to `take` rows strictly after `afterAwardId` (keyset). */
  listVisibleAwards(
    scope: RecognitionAudienceScope,
    studentId: string,
    take: number,
    afterAwardId: string | null,
  ): Promise<AudienceAwardRow[]>;
}

export const RECOGNITION_AUDIENCE_STORE = Symbol('RECOGNITION_AUDIENCE_STORE');

/**
 * FR-011 / FR-010 audience read. The projection carries only the award identity,
 * the definition text alternative and version markers: no score, rank or
 * leaderboard position.
 */
@Injectable()
export class RecognitionAudienceService {
  constructor(
    @Inject(RECOGNITION_AUDIENCE_STORE)
    private readonly store: RecognitionAudienceStore,
  ) {}

  async listStudentAwards(
    scope: RecognitionAudienceScope,
    studentId: string,
    limit: number,
    after?: string,
  ) {
    const afterAwardId = decodeAudienceCursor(after, scope, studentId);
    const rows = await this.store.listVisibleAwards(
      scope,
      studentId,
      limit + 1,
      afterAwardId,
    );
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    return {
      items: page.map((row) => ({
        awardId: row.awardId,
        definitionId: row.definitionId,
        altText: row.altText,
        versionNo: row.versionNo,
        corrected: row.versionNo > 1,
        supersedesId: row.supersedesId,
      })),
      limit,
      hasMore,
      nextCursor:
        hasMore && last
          ? encodeAudienceCursor(scope, studentId, last.awardId)
          : null,
    };
  }
}
