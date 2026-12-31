import { BadRequestException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { OfflineJourneyDescriptor } from '../offline/offline-journey-descriptor';
import { definedSyncPushPayload } from './dto/sync-push-record.dto';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import {
  SYNC_OPERATION_CATALOGUE,
  SyncOperationDescriptor,
  SyncOperationId,
} from './sync-operation-catalogue';
import { assertSyncOperationJourneyAdmitted } from './sync-operation-journey';
import { semanticDigest } from './sync-operation-digest.helper';
import { SyncOfflineProfile, isOperationListed } from './sync-offline-profile';
import { containsSignedAddress } from './sync-signed-address.helper';

export interface ValidatedOperation {
  descriptor: SyncOperationDescriptor;
  payload: ReturnType<typeof definedSyncPushPayload>;
}

/**
 * Everything refused before any read or write (FR-008, FR-029, FR-006, FR-011):
 * closed catalogue, signed release profile, admitted journey, self-dependency
 * and the semantic digest. The table comes from the catalogue, never the body.
 */
export function validateOperation(
  dto: SyncOperationRecordDto,
  profile: SyncOfflineProfile,
  journeys: Partial<Record<SyncOperationId, OfflineJourneyDescriptor>>,
): ValidatedOperation {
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
  // FR-033: a signed file address is never queued, replayed or kept in a conflict.
  if (containsSignedAddress(dto.payload)) {
    throw new DomainException(
      ErrorCode.SYNC_ENVELOPE_REFUSED,
      'A queued operation must not carry a signed file address',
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
  return { descriptor, payload };
}
