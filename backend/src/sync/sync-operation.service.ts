import { Inject, Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SERIALIZABLE_TX } from '../common/joined-transaction.helper';
import { OfflineJourneyDescriptor } from '../offline/offline-journey-descriptor';
import { PrismaService } from '../prisma/prisma.service';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncOperationId } from './sync-operation-catalogue';
import { SYNC_OPERATION_JOURNEYS } from './sync-operation-journey';
import {
  SYNC_OFFLINE_RELEASE_PROFILE,
  SyncOfflineProfile,
} from './sync-offline-profile';
import { validateOperation } from './sync-operation-validate.helper';
import { readConflictServerRecord } from './sync-operation-base.helper';
import {
  readConflictSchool,
  resolveOperationScope,
} from './sync-operation-school.helper';
import {
  persistOperationConflict,
  readConflictByIntent,
} from './sync-conflict-store.helper';
import {
  conflictFactsFrom,
  versionedConflictError,
} from './sync-operation-conflict-result';
import {
  IntentDispatch,
  OperationCommitDeps,
  Run,
  SyncOperationResult,
  commitOperation,
} from './sync-operation-commit.helper';
import { replayStoredConflict } from './sync-operation-conflict-replay.helper';
import { assertCapturedAuthorityCurrent } from './sync-operation-authority.helper';
import { assertSyncOperationAdmissible } from './sync-operation-admission.helper';
import {
  SECURITY_CAPABILITY_GRANTS,
  type SecurityCapabilityGrantSource,
} from '../security-ops/security-operations-capability.guard';

export type { SyncOperationResult } from './sync-operation-commit.helper';

const MAX_TX_ATTEMPTS = 3;

/** Postgres serialization abort or a concurrent claim of the same intent. */
function isRetryable(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError &&
    (err.code === 'P2034' || err.code === 'P2002')
  );
}

/**
 * Dispatches one generated operation record (FR-008) through the closed
 * catalogue. The intent claim, the domain write, the intent commit and the
 * audit row are ONE transaction (FR-011): a crash or refusal rolls all of them
 * back, so nothing is left PENDING to re-apply. Authorization and the school
 * predicate run before any base-version check (no 409 oracle).
 */
@Injectable()
export class SyncOperationService {
  private readonly deps: OperationCommitDeps;

  constructor(
    private readonly helper: SyncHelperService,
    private readonly upsertService: SyncUpsertService,
    private readonly deleteAuthz: SyncDeleteAuthzService,
    private readonly prisma: PrismaService,
    // The grant source POST /security-ops/rounds consults; none is bound yet.
    @Optional()
    @Inject(SECURITY_CAPABILITY_GRANTS)
    private readonly securityGrants?: SecurityCapabilityGrantSource,
  ) {
    this.deps = { helper, upsertService, deleteAuthz };
  }

  async submit(
    dto: SyncOperationRecordDto,
    userId: string,
    tenantId: string,
    roles?: string[],
    profile: SyncOfflineProfile = SYNC_OFFLINE_RELEASE_PROFILE,
    journeys: Partial<
      Record<SyncOperationId, OfflineJourneyDescriptor>
    > = SYNC_OPERATION_JOURNEYS,
    // The routes pass the replay dispatch (INV-AUTHZ-597).
    dispatch: IntentDispatch = (effect) =>
      this.prisma.$transaction(effect, SERIALIZABLE_TX),
  ): Promise<SyncOperationResult> {
    const validated = validateOperation(dto, profile, journeys);
    // FR-013: a captured authority tuple that no longer holds is a typed
    // CHANGED_AUTHORITY refusal before scope resolution and before any effect.
    await assertCapturedAuthorityCurrent(
      this.prisma,
      tenantId,
      userId,
      dto,
      profile,
    );
    const scope = await resolveOperationScope(
      this.prisma,
      tenantId,
      userId,
      validated.descriptor,
    );
    // The table's record-independent direct-route authority, before any
    // target or intent read (no existence oracle).
    await assertSyncOperationAdmissible(
      validated.descriptor,
      this.securityGrants,
      tenantId,
      userId,
      this.prisma,
    );
    const prior = await readConflictByIntent(
      this.prisma,
      tenantId,
      dto.intent_id,
    );
    if (prior) {
      return replayStoredConflict(
        this.prisma,
        prior,
        dto,
        validated.payload,
        userId,
      );
    }
    const run: Run = {
      ...validated,
      dto,
      userId,
      tenantId,
      roles,
      scope,
      organizationId: null,
    };
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await dispatch((tx) => commitOperation(this.deps, tx, run));
      } catch (err) {
        if (isRetryable(err) && attempt < MAX_TX_ATTEMPTS) continue;
        throw await this.retainConflict(err, run);
      }
    }
  }

  /**
   * FR-021: a conflict or stale base is persisted (after the operation's own
   * transaction rolled back) as one append-only record retaining both versions,
   * and answered in the versioned shape. Any other error is returned unchanged.
   */
  private async retainConflict(err: unknown, run: Run): Promise<unknown> {
    const facts = conflictFactsFrom(err);
    if (!facts) return err;
    const { dto, descriptor, tenantId, payload } = run;
    const serverVersion =
      facts.serverVersion ??
      (await readConflictServerRecord(
        this.prisma,
        descriptor.table,
        dto.record_id,
        tenantId,
      ));
    const stored = await persistOperationConflict(this.prisma, {
      tenantId,
      principalId: run.userId,
      // A round has no school column: filed under its officer's school.
      organizationId:
        descriptor.table === 'security_rounds'
          ? await readConflictSchool(
              this.prisma,
              descriptor.table,
              dto.record_id,
              payload,
              tenantId,
              run.userId,
            )
          : run.organizationId,
      table: descriptor.table,
      dto,
      payload,
      serverVersion,
      serverUpdatedAt: facts.serverUpdatedAt,
    });
    return versionedConflictError(
      dto,
      payload,
      { ...facts, serverVersion },
      stored,
    );
  }
}
