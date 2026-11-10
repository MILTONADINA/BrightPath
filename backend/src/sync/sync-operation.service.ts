import { BadRequestException, Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertService, SyncUpsertResult } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { definedSyncPushPayload } from './dto/sync-push-record.dto';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import {
  SYNC_OPERATION_CATALOGUE,
  SyncOperationDescriptor,
  SyncOperationId,
} from './sync-operation-catalogue';
import {
  SYNC_OPERATION_JOURNEYS,
  assertSyncOperationJourneyAdmitted,
} from './sync-operation-journey';
import { conflictContractFor } from './sync-operation-conflict-contract';
import { versionedOperationConflict } from './sync-operation-conflict-result';
import { OfflineJourneyDescriptor } from '../offline/offline-journey-descriptor';
import { semanticDigest } from './sync-operation-digest.helper';
import { assertOperationBaseCurrent } from './sync-operation-base.helper';
import {
  assertDependenciesCommitted,
  assertIntentMatches,
  claimOperationIntent,
  findOperationIntent,
  markOperationIntentCommitted,
} from './sync-operation-intent.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  SYNC_OFFLINE_RELEASE_PROFILE,
  SyncOfflineProfile,
  isOperationListed,
} from './sync-offline-profile';

export type SyncOperationResult = SyncUpsertResult | { success: true };

/**
 * Dispatches one generated operation record (FR-008) through the closed
 * catalogue. The table comes from the catalogue descriptor, never the request;
 * the semantic digest must match the canonical operation so a tampered or
 * replayed body is refused before any write.
 */
@Injectable()
export class SyncOperationService {
  constructor(
    private readonly helper: SyncHelperService,
    private readonly upsertService: SyncUpsertService,
    private readonly deleteAuthz: SyncDeleteAuthzService,
    private readonly prisma: PrismaService,
  ) {}

  async submit(
    dto: SyncOperationRecordDto,
    userId: string,
    tenantId: string,
    roles?: string[],
    profile: SyncOfflineProfile = SYNC_OFFLINE_RELEASE_PROFILE,
    journeys: Partial<
      Record<SyncOperationId, OfflineJourneyDescriptor>
    > = SYNC_OPERATION_JOURNEYS,
  ): Promise<SyncOperationResult> {
    // The DTO already restricts operation_id to the catalogue keys; the lookup
    // is still checked so a wider runtime value can never reach a write.
    const descriptor: SyncOperationDescriptor | undefined =
      Object.prototype.hasOwnProperty.call(
        SYNC_OPERATION_CATALOGUE,
        dto.operation_id,
      )
        ? SYNC_OPERATION_CATALOGUE[dto.operation_id]
        : undefined;
    if (!descriptor) {
      throw new DomainException(
        ErrorCode.SYNC_ENVELOPE_REFUSED,
        'Operation is not in the sync catalogue',
      );
    }
    // FR-029: the signed release profile must list the operation (no write before this).
    if (!isOperationListed(profile, dto.operation_id)) {
      throw new DomainException(
        ErrorCode.SYNC_OPERATION_NOT_LISTED,
        'Operation is not listed in the offline release profile',
      );
    }
    // FR-006: an operation without an admitted journey descriptor is refused
    // before any write, even when the release profile lists it.
    assertSyncOperationJourneyAdmitted(dto.operation_id, journeys);
    if (dto.dependencies.includes(dto.intent_id)) {
      throw new BadRequestException('An intent cannot depend on itself');
    }
    const payload = definedSyncPushPayload(dto.payload ?? {});
    if (payload.id !== undefined && payload.id !== dto.record_id) {
      throw new BadRequestException('payload.id must equal record_id');
    }
    const expected = semanticDigest(dto.operation_id, dto.record_id, payload);
    if (expected !== dto.semantic_digest) {
      throw new DomainException(
        ErrorCode.SYNC_OPERATION_DIGEST_MISMATCH,
        'Semantic digest does not match the operation payload',
      );
    }
    const stored = await findOperationIntent(
      this.prisma,
      tenantId,
      dto.intent_id,
    );
    if (stored) {
      assertIntentMatches(stored, dto);
      // A committed intent is a replay: answer success, never a second effect.
      if (stored.status === 'COMMITTED') return { success: true };
    } else {
      await assertDependenciesCommitted(
        this.prisma,
        tenantId,
        dto.dependencies,
      );
      // FR-007 / CTO 09:18: an update of an existing record must carry a current
      // base_version (missing → REQUIRED, stale → STALE) before any write.
      await assertOperationBaseCurrent(
        this.prisma,
        descriptor.table,
        dto.record_id,
        tenantId,
        dto.base_version,
        descriptor.action !== 'delete',
      );
      const claimed = await claimOperationIntent(this.prisma, tenantId, dto);
      if (!claimed) {
        throw new DomainException(
          ErrorCode.SYNC_INTENT_CONFLICT,
          'Intent was claimed by a concurrent request',
        );
      }
    }
    const result = await this.dispatch(
      descriptor,
      dto,
      payload,
      userId,
      tenantId,
      roles,
    );
    // Commit only after the write; a failed write leaves the intent PENDING.
    await markOperationIntentCommitted(this.prisma, tenantId, dto.intent_id);
    return result;
  }

  private async dispatch(
    descriptor: SyncOperationDescriptor,
    dto: SyncOperationRecordDto,
    payload: ReturnType<typeof definedSyncPushPayload>,
    userId: string,
    tenantId: string,
    roles?: string[],
  ): Promise<SyncOperationResult> {
    // FR-020: fail closed unless the operation declares its conflict contract.
    conflictContractFor(dto.operation_id);
    if (descriptor.action === 'delete') {
      await this.deleteAuthz.assertCanDelete(
        descriptor.table,
        dto.record_id,
        tenantId,
        userId,
        roles,
      );
      await this.helper.softDeleteSafe(
        descriptor.table,
        dto.record_id,
        tenantId,
        userId,
      );
      return { success: true };
    }
    // FR-020: the operation's base_version is the only base the server honours;
    // a payload-supplied _base_updated_at never drives the timestamp rule.
    try {
      return await this.upsertService.upsert(
        descriptor.table,
        { ...payload, id: dto.record_id, _base_updated_at: dto.base_version },
        userId,
        tenantId,
        roles,
      );
    } catch (err) {
      // FR-021: a conflict keeps both versions in one versioned result.
      throw versionedOperationConflict(dto, payload, err);
    }
  }
}
