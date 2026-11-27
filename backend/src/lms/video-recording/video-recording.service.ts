import { ConflictException, Injectable } from '@nestjs/common';
import {
  evaluateRecordingStart,
  nextRecordingState,
} from '../../common/graph-lms-video-provider-policy-helper';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  LmsVideoRecordingEmergencyStopDto,
  LmsVideoRecordingIntentDto,
} from './dto/lms-video-recording.dto';
import type { LmsVideoRecordingStateResponseDto } from './dto/lms-video-recording-response.dto';
import {
  VideoRecordingAuthority,
  recordingNotAuthorized,
} from './video-recording-authority.helper';
import {
  activeRecording,
  latestAuthorization,
  latestRecording,
  lessonRowWhere,
  transitionRecording,
  writeRecordingAudit,
} from './video-recording-store.helper';
import {
  recordingStartFacts,
  rethrowRecordingConflict,
  toRecordingStateView,
} from './video-recording-view.helper';
import { emergencyStopActive } from './video-recording-emergency.helper';
import {
  isCurrentHost,
  lessonForEmergencyStop,
  lessonInHostScope,
  requireCurrentHost,
  type RecordingIdentity,
} from './video-recording-host.helper';

/**
 * FR-004 / US-72.4 host recording controls: start, stop and emergency stop.
 * Recording is off by default; `record` is not admitted by any release
 * profile today (OWNER-PROVIDER-001, LB-08), so start always refuses before
 * any domain read. Stop and emergency stop are never gated by the operation:
 * a kill switch tripped mid-recording must still let a host stop it.
 */
@Injectable()
export class VideoRecordingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authority: VideoRecordingAuthority,
  ) {}

  async start(
    id: RecordingIdentity,
    lessonId: string,
    dto: LmsVideoRecordingIntentDto,
  ): Promise<LmsVideoRecordingStateResponseDto> {
    await this.authority.assertRecordOperationEnabled(id.tenantId);
    const scope = await lessonInHostScope(
      this.prisma,
      this.authority,
      id,
      lessonId,
    );
    const grant = await latestAuthorization(this.prisma, scope);
    const replay = await this.prisma.lms_recordings.findFirst({
      where: { ...lessonRowWhere(scope), start_intent_id: dto.intent_id },
    });
    if (replay) return toRecordingStateView(scope, replay, grant);
    const verdict = evaluateRecordingStart(
      recordingStartFacts({
        operationEnabled: true,
        hostAuthorityCurrent: await isCurrentHost(this.authority, id, scope),
        grant,
      }),
    );
    if (!verdict.allowed || !grant) {
      throw recordingNotAuthorized('Recording cannot start for this lesson.', {
        missing: [...verdict.missing],
        withdrawn: verdict.withdrawn,
      });
    }
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        // Lock the grant row: a concurrent withdrawal either commits first
        // (count 0 → refuse) or waits and then stops this recording.
        const held = await tx.lms_recording_authorizations.updateMany({
          where: { ...lessonRowWhere(scope), id: grant.id, withdrawn_at: null },
          data: { updated_at: new Date() },
        });
        if (held.count !== 1) {
          throw recordingNotAuthorized(
            'Recording cannot start for this lesson.',
            {
              missing: ['lawful_basis'],
              withdrawn: true,
            },
          );
        }
        if (await activeRecording(tx, scope)) {
          throw new ConflictException(
            'A recording is already active for this lesson',
          );
        }
        const row = await tx.lms_recordings.create({
          data: {
            ...lessonRowWhere(scope),
            authorization_id: grant.id,
            state: 'recording',
            started_by: id.actorId,
            started_at: new Date(),
            start_intent_id: dto.intent_id,
            last_intent_id: dto.intent_id,
          },
        });
        await writeRecordingAudit(tx, scope, {
          actorId: id.actorId,
          action: 'lms.recording.started',
          resourceType: 'lms_recording',
          resourceId: row.id,
          changes: { authorization_id: grant.id, intent_id: dto.intent_id },
        });
        return row;
      });
      return toRecordingStateView(scope, created, grant);
    } catch (error) {
      rethrowRecordingConflict(error);
    }
  }

  async stop(
    id: RecordingIdentity,
    lessonId: string,
    dto: LmsVideoRecordingIntentDto,
  ): Promise<LmsVideoRecordingStateResponseDto> {
    const scope = await lessonInHostScope(
      this.prisma,
      this.authority,
      id,
      lessonId,
    );
    await requireCurrentHost(this.authority, id, scope);
    return this.prisma.$transaction(async (tx) => {
      const grant = await latestAuthorization(tx, scope);
      const active = await activeRecording(tx, scope);
      if (!active) {
        // Already stopped (a replay or a lost race): report, change nothing.
        return toRecordingStateView(
          scope,
          await latestRecording(tx, scope),
          grant,
        );
      }
      const next = nextRecordingState('recording', 'stop');
      const moved =
        next !== null &&
        (await transitionRecording(tx, scope, active.id, 'recording', {
          state: next,
          stopped_by: id.actorId,
          stopped_at: new Date(),
          last_intent_id: dto.intent_id,
        }));
      if (!moved || !next) {
        throw new ConflictException('The recording changed state concurrently');
      }
      await writeRecordingAudit(tx, scope, {
        actorId: id.actorId,
        action: 'lms.recording.stopped',
        resourceType: 'lms_recording',
        resourceId: active.id,
        changes: { intent_id: dto.intent_id },
      });
      return toRecordingStateView(scope, { id: active.id, state: next }, grant);
    });
  }

  /** Always allowed to the host or an emergency-stop capability holder. */
  async emergencyStop(
    id: RecordingIdentity,
    lessonId: string,
    dto: LmsVideoRecordingEmergencyStopDto,
  ): Promise<LmsVideoRecordingStateResponseDto> {
    const scope = await lessonForEmergencyStop(
      this.prisma,
      this.authority,
      id,
      lessonId,
    );
    return this.prisma.$transaction(async (tx) => {
      const recording = await emergencyStopActive(tx, scope, {
        actorId: id.actorId,
        intentId: dto.intent_id,
        reason: dto.reason,
        cause: 'emergency_stop',
      });
      const grant = await latestAuthorization(tx, scope);
      return toRecordingStateView(scope, recording, grant);
    });
  }
}
