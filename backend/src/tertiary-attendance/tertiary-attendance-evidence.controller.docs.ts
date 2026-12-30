import { applyDecorators } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { EvidenceMutationDocs } from './tertiary-attendance-evidence-flow.helper';
import {
  TertiaryAttendanceQrChallengeViewDto,
  TertiaryAttendanceQrResponseViewDto,
} from './dto/evidence-qr.dto';
import {
  TertiaryAttendanceNfcBatchViewDto,
  TertiaryAttendanceNfcCardRevocationViewDto,
} from './dto/evidence-nfc.dto';
import {
  TertiaryAttendanceBiometricDeniedDto,
  TertiaryAttendanceBiometricEnrolmentViewDto,
  TertiaryAttendanceBiometricMatchViewDto,
} from './dto/evidence-biometric.dto';

/**
 * Swagger-only decorators of `TertiaryAttendanceEvidenceController`, composed
 * per route. `applyDecorators` applies its list first to last, while stacked
 * decorators apply bottom-up, so each list is the former stack reversed: the
 * Swagger metadata (and so the OpenAPI document) is built in the same order.
 * Roles, capability/admission operations and throttles stay on the controller.
 */
export const EvidenceControllerDocs = () =>
  applyDecorators(
    ApiForbiddenResponse({
      description:
        'TERTIARY_ATTENDANCE_DISABLED or TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED (admission)',
    }),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
    ApiBearerAuth('supabase-jwt'),
    ApiTags('Tertiary Attendance'),
  );

export const ApiQrChallengeIssueCreated = () =>
  applyDecorators(
    ApiConflictResponse({
      description:
        'TERTIARY_ATTENDANCE_QR_REJECTED: issuer_unauthorised or session_inactive',
    }),
    ApiCreatedResponse({ type: TertiaryAttendanceQrChallengeViewDto }),
    EvidenceMutationDocs(
      'Issue a short-lived, session- and offering-bound QR challenge (FR-011)',
    ),
  );

export const ApiQrResponseSubmitCreated = () =>
  applyDecorators(
    ApiCreatedResponse({ type: TertiaryAttendanceQrResponseViewDto }),
    EvidenceMutationDocs(
      'Submit a one-use QR response; becomes reviewed evidence at most, never presence (FR-011)',
    ),
  );

export const ApiNfcBatchSubmitCreated = () =>
  applyDecorators(
    ApiCreatedResponse({ type: TertiaryAttendanceNfcBatchViewDto }),
    EvidenceMutationDocs(
      'Submit an attested NFC reader batch; ordered by device sequence, commits no mark (FR-012)',
    ),
  );

export const ApiNfcCardRevokeCreated = () =>
  applyDecorators(
    ApiCreatedResponse({ type: TertiaryAttendanceNfcCardRevocationViewDto }),
    EvidenceMutationDocs(
      'Revoke a lost or shared NFC card immediately; prior evidence retained (FR-012)',
    ),
  );

export const ApiBiometricEnrolCreated = () =>
  applyDecorators(
    ApiForbiddenResponse({
      type: TertiaryAttendanceBiometricDeniedDto,
      description: 'TERTIARY_ATTENDANCE_BIOMETRIC_PREREQUISITE_MISSING',
    }),
    ApiCreatedResponse({
      type: TertiaryAttendanceBiometricEnrolmentViewDto,
      description: 'Never returned while disabled',
    }),
    EvidenceMutationDocs(
      'Biometric enrolment: disabled until every FR-009 prerequisite is approved',
    ),
  );

export const ApiBiometricMatchCreated = () =>
  applyDecorators(
    ApiForbiddenResponse({
      type: TertiaryAttendanceBiometricDeniedDto,
      description: 'TERTIARY_ATTENDANCE_BIOMETRIC_PREREQUISITE_MISSING',
    }),
    ApiCreatedResponse({
      type: TertiaryAttendanceBiometricMatchViewDto,
      description: 'Never returned while disabled',
    }),
    EvidenceMutationDocs(
      'Biometric match: disabled; a match is separate evidence and never commits attendance (FR-009)',
    ),
  );
