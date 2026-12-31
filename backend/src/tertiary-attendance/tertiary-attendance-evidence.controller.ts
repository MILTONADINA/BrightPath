import {
  Body,
  Controller,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { TertiaryAttendanceOperation } from './tertiary-attendance-admission.service';
import { TertiaryAttendanceAdmissionGuard } from './tertiary-attendance-admission.guard';
import {
  EVIDENCE_CARD_ADMIN_ROLES,
  EVIDENCE_LEARNER_ROLES,
  EVIDENCE_LECTURER_ROLES,
  evidenceActor,
  PER_READER_THROTTLE,
  PER_SESSION_THROTTLE,
  TertiaryAttendanceCardRevokeOperation,
} from './tertiary-attendance-evidence-flow.helper';
import { TertiaryAttendanceEvidenceService } from './tertiary-attendance-evidence.service';
import * as docs from './tertiary-attendance-evidence.controller.docs';
import {
  TertiaryAttendanceQrChallengeIssueDto,
  TertiaryAttendanceQrChallengeViewDto,
  TertiaryAttendanceQrResponseSubmitDto,
  TertiaryAttendanceQrResponseViewDto,
} from './dto/evidence-qr.dto';
import {
  TertiaryAttendanceNfcBatchSubmitDto,
  TertiaryAttendanceNfcBatchViewDto,
  TertiaryAttendanceNfcCardRevocationDto,
  TertiaryAttendanceNfcCardRevocationViewDto,
} from './dto/evidence-nfc.dto';
import {
  TertiaryAttendanceBiometricEnrolmentDto,
  TertiaryAttendanceBiometricMatchDto,
  TertiaryAttendanceBiometricMatchViewDto,
} from './dto/evidence-biometric.dto';

/**
 * FR-009 / FR-011 / FR-012 capture evidence (features/feature-85). Guard order:
 * auth -> role entry -> admission (before the ValidationPipe, so a disabled
 * operation answers one denial before any DTO check or domain read).
 */
@docs.EvidenceControllerDocs()
@Controller('tertiary/attendance')
@UseGuards(SupabaseGuard, RolesGuard, TertiaryAttendanceAdmissionGuard)
export class TertiaryAttendanceEvidenceController {
  constructor(private readonly evidence: TertiaryAttendanceEvidenceService) {}

  @Post('sessions/:id/qr-challenges')
  @Roles(...EVIDENCE_LECTURER_ROLES)
  @AdmitsSchoolGrant('tertiary.attendance.qr.issue')
  @TertiaryAttendanceOperation('tertiary.attendance.qr.issue', 'qr')
  @Throttle(PER_SESSION_THROTTLE)
  @docs.ApiQrChallengeIssueCreated()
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
  @docs.ApiQrResponseSubmitCreated()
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
  @AdmitsSchoolGrant('tertiary.attendance.nfc.batch')
  @TertiaryAttendanceOperation('tertiary.attendance.nfc.batch', 'nfc')
  @Throttle(PER_READER_THROTTLE)
  @docs.ApiNfcBatchSubmitCreated()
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
  @docs.ApiNfcCardRevokeCreated()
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
  @TertiaryAttendanceOperation(
    'tertiary.attendance.biometric.manage',
    'biometric',
  )
  @docs.ApiBiometricEnrolCreated()
  enrolBiometric(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryAttendanceBiometricEnrolmentDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<never> {
    return this.evidence.enrolBiometric(evidenceActor(req), dto, key);
  }

  @Post('biometrics/matches')
  @Roles(...EVIDENCE_LECTURER_ROLES)
  @TertiaryAttendanceOperation(
    'tertiary.attendance.biometric.manage',
    'biometric',
  )
  @docs.ApiBiometricMatchCreated()
  matchBiometric(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryAttendanceBiometricMatchDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<TertiaryAttendanceBiometricMatchViewDto> {
    return this.evidence.matchBiometric(evidenceActor(req), dto, key);
  }
}
