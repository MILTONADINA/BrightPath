import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { nextRecordingState } from '../../common/graph-lms-video-provider-policy-helper';
import {
  activeRecording,
  latestRecording,
  transitionRecording,
  writeRecordingAudit,
  type RecordingLessonScope,
} from './video-recording-store.helper';
import type { RecordingRowView } from './video-recording-view.helper';

/**
 * Emergency-stops the lesson's active recording inside `tx` and records the
 * emergency-stop record (actor, time, reason) on the row. Consent withdrawal
 * and lost host authority are the same transition (`nextRecordingState`).
 * With nothing recording it changes no row but still audits the attempt, so
 * an emergency stop is never a silent no-op and never an error.
 */
export async function emergencyStopActive(
  tx: Prisma.TransactionClient,
  scope: RecordingLessonScope,
  input: {
    readonly actorId: string;
    readonly intentId: string;
    readonly reason: string;
    readonly cause:
      'emergency_stop' | 'consent_withdrawn' | 'host_authority_lost';
    /** False when the caller audits its own event (consent withdrawal). */
    readonly auditWhenIdle?: boolean;
  },
): Promise<RecordingRowView | null> {
  const active = await activeRecording(tx, scope);
  if (!active && input.auditWhenIdle === false) {
    return latestRecording(tx, scope);
  }
  if (!active) {
    await writeRecordingAudit(tx, scope, {
      actorId: input.actorId,
      action: 'lms.recording.emergency_stopped',
      resourceType: 'lms_recording',
      resourceId: null,
      changes: {
        intent_id: input.intentId,
        cause: input.cause,
        outcome: 'no_active_recording',
      },
    });
    return latestRecording(tx, scope);
  }
  const next = nextRecordingState('recording', input.cause);
  const moved =
    next !== null &&
    (await transitionRecording(tx, scope, active.id, 'recording', {
      state: next,
      emergency_stopped_by: input.actorId,
      emergency_stopped_at: new Date(),
      emergency_stop_reason: input.reason,
      emergency_stop_cause: input.cause,
      last_intent_id: input.intentId,
    }));
  if (!moved || !next) {
    throw new ConflictException('The recording changed state concurrently');
  }
  await writeRecordingAudit(tx, scope, {
    actorId: input.actorId,
    action: 'lms.recording.emergency_stopped',
    resourceType: 'lms_recording',
    resourceId: active.id,
    changes: {
      intent_id: input.intentId,
      cause: input.cause,
      outcome: 'stopped',
    },
  });
  return { id: active.id, state: next };
}
