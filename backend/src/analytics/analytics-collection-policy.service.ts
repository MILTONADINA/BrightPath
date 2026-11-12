import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  CollectionAvailability,
  PARTICIPATION_COLLECTION,
  WithdrawalPurgeStep,
  planWithdrawalPurge,
} from './lms-analytics-policy-guard.helper';

export interface CollectionScope {
  tenantId: string;
  organizationId: string;
}

export interface CollectionVersion {
  id: string;
  collectionCode: string;
  versionNo: number;
  state: 'ACTIVE' | 'WITHDRAWN';
  policyRef: string;
  intentId: string;
}

export interface CollectionVersionWrite {
  id: string;
  collectionCode: string;
  versionNo: number;
  state: 'ACTIVE' | 'WITHDRAWN';
  policyRef: string;
  intentId: string;
  actorId: string;
}

/**
 * Persistence port. Every method predicates tenant_id and organization_id.
 * `commitVersion` writes the version, runs the purge plan and the audit row in
 * one transaction; it throws `INTENT_ALREADY_RECORDED` on an intent unique race
 * and `COLLECTION_VERSION_RACE` on a version unique race.
 */
export interface CollectionPolicyStore {
  findLatest(
    scope: CollectionScope,
    collectionCode: string,
  ): Promise<CollectionVersion | null>;
  findByIntent(
    scope: CollectionScope,
    intentId: string,
  ): Promise<CollectionVersion | null>;
  commitVersion(
    scope: CollectionScope,
    row: CollectionVersionWrite,
    plan: WithdrawalPurgeStep[],
  ): Promise<Record<string, number>>;
}

export const COLLECTION_POLICY_STORE = Symbol('COLLECTION_POLICY_STORE');

export interface CollectionCommand {
  intentId: string;
  collectionCode: string;
  policyRef: string;
}

export interface CollectionResult {
  collectionCode: string;
  versionNo: number;
  state: 'ACTIVE' | 'WITHDRAWN';
  replayed: boolean;
  purged: Record<string, number>;
}

/**
 * FR-004 / LB-07: the school's collection policy is a versioned record with no
 * default. Configuring starts collection under a signed version; withdrawal
 * appends a WITHDRAWN version and purges projections in the same transaction.
 */
@Injectable()
export class AnalyticsCollectionPolicyService {
  constructor(
    @Inject(COLLECTION_POLICY_STORE)
    private readonly store: CollectionPolicyStore,
  ) {}

  /** Current availability; no version means the collection is not configured. */
  async availability(
    scope: CollectionScope,
    collectionCode: string = PARTICIPATION_COLLECTION,
  ): Promise<CollectionAvailability> {
    const latest = await this.store.findLatest(scope, collectionCode);
    if (!latest) return 'NOT_CONFIGURED';
    return latest.state === 'ACTIVE' ? 'ACTIVE' : 'WITHDRAWN';
  }

  async configure(
    scope: CollectionScope,
    actorId: string,
    input: CollectionCommand,
  ): Promise<CollectionResult> {
    const replay = await this.store.findByIntent(scope, input.intentId);
    if (replay) return this.replayResult(replay, input);
    const latest = await this.store.findLatest(scope, input.collectionCode);
    if (latest?.state === 'ACTIVE') {
      throw new ConflictException({
        code: 'ANALYTICS.COLLECTION.ALREADY_ACTIVE',
      });
    }
    return this.commit(scope, actorId, input, 'ACTIVE', latest?.versionNo ?? 0);
  }

  async withdraw(
    scope: CollectionScope,
    actorId: string,
    input: CollectionCommand,
  ): Promise<CollectionResult> {
    const replay = await this.store.findByIntent(scope, input.intentId);
    if (replay) return this.replayResult(replay, input);
    const latest = await this.store.findLatest(scope, input.collectionCode);
    if (latest?.state !== 'ACTIVE') {
      throw new ConflictException({
        code: 'ANALYTICS.COLLECTION.NOT_ACTIVE',
      });
    }
    return this.commit(scope, actorId, input, 'WITHDRAWN', latest.versionNo);
  }

  private async commit(
    scope: CollectionScope,
    actorId: string,
    input: CollectionCommand,
    state: 'ACTIVE' | 'WITHDRAWN',
    previousVersion: number,
  ): Promise<CollectionResult> {
    // Withdrawal stops collection and purges copies (CTO decision, FR-004).
    const plan =
      state === 'WITHDRAWN'
        ? planWithdrawalPurge([
            'participation_indicator_values',
            'participation_contests',
            'support_cues',
            'recognition_awards',
            'recognition_audience_history',
          ])
        : [];
    const row: CollectionVersionWrite = {
      id: randomUUID(),
      collectionCode: input.collectionCode,
      versionNo: previousVersion + 1,
      state,
      policyRef: input.policyRef,
      intentId: input.intentId,
      actorId,
    };
    try {
      const purged = await this.store.commitVersion(scope, row, plan);
      return {
        collectionCode: row.collectionCode,
        versionNo: row.versionNo,
        state,
        replayed: false,
        purged,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (message === 'INTENT_ALREADY_RECORDED') {
        const raced = await this.store.findByIntent(scope, input.intentId);
        if (raced) return this.replayResult(raced, input);
      }
      if (
        message === 'INTENT_ALREADY_RECORDED' ||
        message === 'COLLECTION_VERSION_RACE'
      ) {
        throw new ConflictException({ code: 'ANALYTICS.COLLECTION.CONFLICT' });
      }
      throw error;
    }
  }

  private replayResult(
    replay: CollectionVersion,
    input: CollectionCommand,
  ): CollectionResult {
    if (
      replay.collectionCode !== input.collectionCode ||
      replay.policyRef !== input.policyRef
    ) {
      throw new ConflictException({ code: 'ANALYTICS.INTENT.REUSED' });
    }
    return {
      collectionCode: replay.collectionCode,
      versionNo: replay.versionNo,
      state: replay.state,
      replayed: true,
      purged: {},
    };
  }
}
