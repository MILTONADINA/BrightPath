import { Injectable } from '@nestjs/common';
import { scopeCoversOrganization } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  LmsVideoRecordingConsentDto,
  LmsVideoRecordingWithdrawDto,
} from './dto/lms-video-recording.dto';
import type { LmsVideoRecordingStateResponseDto } from './dto/lms-video-recording-response.dto';
import { RECORDING_CAPABILITY } from './video-recording.capability-refs';
import {
  VideoRecordingAuthority,
  recordingNotAuthorized,
} from './video-recording-authority.helper';
import {
  findLessonInScope,
  latestAuthorization,
  latestRecording,
  lessonRowWhere,
  writeRecordingAudit,
} from './video-recording-store.helper';
import {
  rethrowRecordingConflict,
  toRecordingStateView,
} from './video-recording-view.helper';
import { emergencyStopActive } from './video-recording-emergency.helper';
import {
  requireCurrentHost,
  type RecordingIdentity,
} from './video-recording-host.helper';

/**
 * FR-004 lawful-purpose/consent grants, their withdrawal and the (disabled)
 * publication of a quarantined recording. Grants are attributable and
 * append-only; withdrawal withdraws every current grant for the lesson and
 * emergency-stops an active recording in the same transaction.
 */
@Injectable()
export class VideoRecordingConsentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authority: VideoRecordingAuthority,
  ) {}

  /** Recording a grant is part of `record`: disabled ⇒ refused before reads. */
  async grant(
    id: RecordingIdentity,
    lessonId: string,
    dto: LmsVideoRecordingConsentDto,
  ): Promise<LmsVideoRecordingStateResponseDto> {
    await this.authority.assertRecordOperationEnabled(id.tenantId);
    const granted = await this.authority.scopeFor(
      id.tenantId,
      id.actorId,
      RECORDING_CAPABILITY.authorize,
    );
    const scope = await findLessonInScope(
      this.prisma,
      id.tenantId,
      lessonId,
      granted,
    );
    const replay = await this.prisma.lms_recording_authorizations.findFirst({
      where: { ...lessonRowWhere(scope), intent_id: dto.intent_id },
      select: { id: true },
    });
    if (replay) {
      return toRecordingStateView(
        scope,
        await latestRecording(this.prisma, scope),
        await latestAuthorization(this.prisma, scope),
      );
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.lms_recording_authorizations.create({
          data: {
            ...lessonRowWhere(scope),
            lawful_basis_ref: dto.lawful_basis_ref,
            notice_ref: dto.notice_ref,
            minor_protection_ref: dto.minor_protection_ref ?? null,
            retention_ref: dto.retention_ref ?? null,
            caption_ref: dto.caption_ref ?? null,
            provider_controls_ref: dto.provider_controls_ref ?? null,
            emergency_stop_ref: dto.emergency_stop_ref ?? null,
            granted_by: id.actorId,
            granted_at: new Date(),
            intent_id: dto.intent_id,
          },
        });
        await writeRecordingAudit(tx, scope, {
          actorId: id.actorId,
          action: 'lms.recording.authorized',
          resourceType: 'lms_recording_authorization',
          resourceId: row.id,
          changes: {
            intent_id: dto.intent_id,
            minor_protection_present: !!row.minor_protection_ref,
            retention_present: !!row.retention_ref,
            caption_present: !!row.caption_ref,
            provider_controls_present: !!row.provider_controls_ref,
            emergency_stop_present: !!row.emergency_stop_ref,
          },
        });
        return toRecordingStateView(
          scope,
          await latestRecording(tx, scope),
          row,
        );
      });
    } catch (error) {
      rethrowRecordingConflict(error);
    }
  }

  /**
   * Withdrawal is never gated by the operation (it only removes authority).
   * Allowed to a withdraw or authorize capability holder in the lesson's
   * school, or to the current host.
   */
  async withdraw(
    id: RecordingIdentity,
    lessonId: string,
    dto: LmsVideoRecordingWithdrawDto,
  ): Promise<LmsVideoRecordingStateResponseDto> {
    const holder = await this.authority.scopeForAny(id.tenantId, id.actorId, [
      RECORDING_CAPABILITY.withdraw,
      RECORDING_CAPABILITY.authorize,
    ]);
    const visible = await this.authority.scopeForAny(id.tenantId, id.actorId, [
      RECORDING_CAPABILITY.withdraw,
      RECORDING_CAPABILITY.authorize,
      RECORDING_CAPABILITY.host,
    ]);
    const scope = await findLessonInScope(
      this.prisma,
      id.tenantId,
      lessonId,
      visible,
    );
    if (!holder || !scopeCoversOrganization(holder, scope.organizationId)) {
      await requireCurrentHost(this.authority, id, scope);
    }
    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const withdrawn = await tx.lms_recording_authorizations.updateMany({
        where: { ...lessonRowWhere(scope), withdrawn_at: null },
        data: {
          withdrawn_at: now,
          withdrawn_by: id.actorId,
          withdrawal_reason: dto.reason,
          withdrawal_intent_id: dto.intent_id,
          updated_at: now,
        },
      });
      if (withdrawn.count > 0) {
        await writeRecordingAudit(tx, scope, {
          actorId: id.actorId,
          action: 'lms.recording.withdrawn',
          resourceType: 'lms_recording_authorization',
          resourceId: null,
          changes: {
            intent_id: dto.intent_id,
            grants_withdrawn: withdrawn.count,
          },
        });
      }
      const recording = await emergencyStopActive(tx, scope, {
        actorId: id.actorId,
        intentId: dto.intent_id,
        reason: dto.reason,
        cause: 'consent_withdrawn',
        auditWhenIdle: false,
      });
      const grant = await latestAuthorization(tx, scope);
      return toRecordingStateView(scope, recording, grant);
    });
  }

  /**
   * POST /lms/recordings/:id/publish. Release goes only through the
   * BPB-LMS-CONTENT publication flow, which is not built (feature 66; file
   * lifecycle disabled by OWNER-FILE-001), and needs the separate publish
   * capability (`RECORDING_CAPABILITY.publish`). Refused before any domain
   * read: nothing leaves quarantine.
   */
  publish(_id: RecordingIdentity, _recordingId: string): Promise<never> {
    return Promise.reject(
      recordingNotAuthorized('Recording publication is not available.'),
    );
  }
}
