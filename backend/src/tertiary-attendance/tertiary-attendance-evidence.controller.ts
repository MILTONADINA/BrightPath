import { Body, Controller, Headers, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth, ApiConflictResponse, ApiCreatedResponse, ApiForbiddenResponse, ApiTags, ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  TertiaryAttendanceAdmissionGuard,
  TertiaryAttendanceOperation,
} from './tertiary-attendance-admission.service';
import {
  EVIDENCE_CARD_ADMIN_ROLES, EVIDENCE_LEARNER_ROLES, EVIDENCE_LECTURER_ROLES, EvidenceMutationDocs,
  evidenceActor, PER_READER_THROTTLE, PER_SESSION_THROTTLE, TertiaryAttendanceCardRevokeOperation,
} from './tertiary-attendance-evidence-flow.helper';
import { TertiaryAttendanceEvidenceService } from './tertiary-attendance-evidence.service';
import {
  TertiaryAttendanceQrChallengeIssueDto, TertiaryAttendanceQrChallengeViewDto,
  TertiaryAttendanceQrResponseSubmitDto, TertiaryAttendanceQrResponseViewDto,
} from './dto/evidence-qr.dto';
import {
  TertiaryAttendanceNfcBatchSubmitDto, TertiaryAttendanceNfcBatchViewDto,
  TertiaryAttendanceNfcCardRevocationDto, TertiaryAttendanceNfcCardRevocationViewDto,
} from './dto/evidence-nfc.dto';
import {
  TertiaryAttendanceBiometricDeniedDto, TertiaryAttendanceBiometricEnrolmentDto,
  TertiaryAttendanceBiometricEnrolmentViewDto, TertiaryAttendanceBiometricMatchDto,
  TertiaryAttendanceBiometricMatchViewDto,
} from './dto/evidence-biometric.dto';

/**
 * FR-009 / FR-011 / FR-012 capture evidence (features/feature-85). Guard order:
 * auth -> role entry -> admission (before the ValidationPipe, so a disabled
 * operation answers one denial before any DTO check or domain read).
 */
@ApiTags('Tertiary Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'TERTIARY_ATTENDANCE_DISABLED or TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED (admission)' })
@Controller('tertiary/attendance')
@UseGuards(SupabaseGuard, RolesGuard, TertiaryAttendanceAdmissionGuard)
export class TertiaryAttendanceEvidenceController {
  constructor(private readonly evidence: TertiaryAttendanceEvidenceService) {}

  @Post('sessions/:id/qr-challenges')
  @Roles(...EVIDENCE_LECTURER_ROLES)
  @TertiaryAttendanceOperation('tertiary.attendance.qr.issue', 'qr')
  @Throttle(PER_SESSION_THROTTLE)
  @EvidenceMutationDocs('Issue a short-lived, session- and offering-bound QR challenge (FR-011)')
  @ApiCreatedResponse({ type: TertiaryAttendanceQrChallengeViewDto })
  @ApiConflictResponse({ description: 'TERTIARY_ATTENDANCE_QR_REJECTED: issuer_unauthorised or session_inactive' })
  issueQrChallenge(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryAttendanceQrChallengeIssueDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<TertiaryAttendanceQrChallengeViewDto> {
    return this.evidence.issueQrChallenge(evidenceActor(req), id, dto, key);
  }

  @Post('sessions/:id/qr-responses')
  @Roles(...EVIDENCE_LEARNER_ROLES)
  @TertiaryAttendanceOperation('tertiary.attendance.qr.respond', 'qr')
  @EvidenceMutationDocs('Submit a one-use QR response; becomes reviewed evidence at most, never presence (FR-011)')
  @ApiCreatedResponse({ type: TertiaryAttendanceQrResponseViewDto })
  submitQrResponse(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryAttendanceQrResponseSubmitDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<TertiaryAttendanceQrResponseViewDto> {
    return this.evidence.submitQrResponse(evidenceActor(req), id, dto, key);
  }

  @Post('nfc/batches')
  @Roles(...EVIDENCE_LECTURER_ROLES)
  @TertiaryAttendanceOperation('tertiary.attendance.nfc.batch', 'nfc')
  @Throttle(PER_READER_THROTTLE)
  @EvidenceMutationDocs('Submit an attested NFC reader batch; ordered by device sequence, commits no mark (FR-012)')
  @ApiCreatedResponse({ type: TertiaryAttendanceNfcBatchViewDto })
  submitNfcBatch(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryAttendanceNfcBatchSubmitDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<TertiaryAttendanceNfcBatchViewDto> {
    return this.evidence.submitNfcBatch(evidenceActor(req), dto, key);
  }

  @Post('nfc/cards/:id/revocations')
  @Roles(...EVIDENCE_CARD_ADMIN_ROLES)
  @TertiaryAttendanceCardRevokeOperation()
  @EvidenceMutationDocs('Revoke a lost or shared NFC card immediately; prior evidence retained (FR-012)')
  @ApiCreatedResponse({ type: TertiaryAttendanceNfcCardRevocationViewDto })
  revokeNfcCard(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryAttendanceNfcCardRevocationDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<TertiaryAttendanceNfcCardRevocationViewDto> {
    return this.evidence.revokeNfcCard(evidenceActor(req), id, dto, key);
  }

  @Post('biometrics/enrolments')
  @Roles(...EVIDENCE_CARD_ADMIN_ROLES)
  @TertiaryAttendanceOperation('tertiary.attendance.biometric.manage', 'biometric')
  @EvidenceMutationDocs('Biometric enrolment: disabled until every FR-009 prerequisite is approved')
  @ApiCreatedResponse({ type: TertiaryAttendanceBiometricEnrolmentViewDto, description: 'Never returned while disabled' })
  @ApiForbiddenResponse({ type: TertiaryAttendanceBiometricDeniedDto, description: 'TERTIARY_ATTENDANCE_BIOMETRIC_PREREQUISITE_MISSING' })
  enrolBiometric(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryAttendanceBiometricEnrolmentDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<never> {
    return this.evidence.enrolBiometric(evidenceActor(req), dto, key);
  }

  @Post('biometrics/matches')
  @Roles(...EVIDENCE_LECTURER_ROLES)
  @TertiaryAttendanceOperation('tertiary.attendance.biometric.manage', 'biometric')
  @EvidenceMutationDocs('Biometric match: disabled; a match is separate evidence and never commits attendance (FR-009)')
  @ApiCreatedResponse({ type: TertiaryAttendanceBiometricMatchViewDto, description: 'Never returned while disabled' })
  @ApiForbiddenResponse({ type: TertiaryAttendanceBiometricDeniedDto, description: 'TERTIARY_ATTENDANCE_BIOMETRIC_PREREQUISITE_MISSING' })
  matchBiometric(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryAttendanceBiometricMatchDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<TertiaryAttendanceBiometricMatchViewDto> {
    return this.evidence.matchBiometric(evidenceActor(req), dto, key);
  }
}
