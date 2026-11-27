import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  isOpaqueProviderIdentity,
  mayPublishRecording,
  nextRecordingState,
  recordingAccessFromAbsence,
  type RecordingState,
} from '../../common/graph-lms-video-provider-policy-helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  lessonRowWhere,
  transitionRecording,
  writeRecordingAudit,
  type RecordingLessonScope,
} from './video-recording-store.helper';

/**
 * Accepted recording bytes always enter quarantine (FR-004). Called by the
 * authenticated, correlated provider-callback path (FR-003) with the scope
 * that correlation proved; it is never an HTTP route and never takes a URL:
 * only an opaque storage object ref is stored, and it is never returned.
 */
export async function quarantineAcceptedBytes(
  prisma: PrismaService,
  scope: RecordingLessonScope,
  input: {
    readonly recordingId: string;
    readonly storageObjectRef: string;
    readonly intentId: string;
  },
): Promise<{ readonly recording_id: string; readonly state: 'quarantined' }> {
  if (!isOpaqueProviderIdentity(input.storageObjectRef)) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Recording bytes must be referenced by an opaque storage object id.',
    );
  }
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const row = await tx.lms_recordings.findFirst({
      where: { ...lessonRowWhere(scope), id: input.recordingId },
      select: { id: true, state: true, storage_object_ref: true },
    });
    if (!row) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Recording not found',
      );
    }
    if (
      row.state === 'quarantined' &&
      row.storage_object_ref === input.storageObjectRef
    ) {
      return { recording_id: row.id, state: 'quarantined' as const };
    }
    const from = row.state as RecordingState;
    const next = nextRecordingState(from, 'bytes_accepted');
    const moved =
      next === 'quarantined' &&
      (await transitionRecording(tx, scope, row.id, from, {
        state: next,
        storage_object_ref: input.storageObjectRef,
        quarantined_at: new Date(),
        last_intent_id: input.intentId,
      }));
    if (!moved) {
      // Bytes for a still-running or already-released recording are refused;
      // the caller holds the callback (FR-003), nothing is published.
      throw new ConflictException(
        'Recording cannot accept bytes in its current state',
      );
    }
    await writeRecordingAudit(tx, scope, {
      actorId: null,
      action: 'lms.recording.quarantined',
      resourceType: 'lms_recording',
      resourceId: row.id,
      changes: { intent_id: input.intentId, from_state: from },
    });
    return { recording_id: row.id, state: 'quarantined' as const };
  });
}

/**
 * Whether a quarantined recording could be released. Always false today:
 * the publication flow (BPB-LMS-CONTENT) is not built, and even when it is,
 * a withdrawn grant blocks release (`mayPublishRecording`).
 */
export function quarantinedRecordingReleasable(facts: {
  readonly state: RecordingState;
  readonly authorizationWithdrawn: boolean;
  readonly publicationFlowAvailable: boolean;
}): boolean {
  return facts.publicationFlowAvailable && mayPublishRecording(facts);
}

/** A learner's absence never yields a recording-access grant. */
export function recordingAccessForAbsentLearner(): false {
  return recordingAccessFromAbsence({ wasAbsent: true });
}
