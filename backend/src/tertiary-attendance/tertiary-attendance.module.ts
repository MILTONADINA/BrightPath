import { Module } from '@nestjs/common';
import {
  TERTIARY_ATTENDANCE_FLAG_SOURCE_PROVIDER,
  TertiaryAttendanceAdmissionGuard,
  TertiaryAttendanceAdmissionService,
} from './tertiary-attendance-admission.service';
import { TertiaryAttendanceCaptureController } from './tertiary-attendance-capture.controller';
import { TertiaryAttendanceCaptureService } from './tertiary-attendance-capture.service';
import { TertiaryAttendanceEvidenceController } from './tertiary-attendance-evidence.controller';
import { TERTIARY_ATTENDANCE_EVIDENCE_STORE_PROVIDER } from './tertiary-attendance-evidence-flow.helper';
import { TertiaryAttendanceEvidenceService } from './tertiary-attendance-evidence.service';
import { TertiaryAttendanceSessionsController } from './tertiary-attendance-sessions.controller';
import { TertiaryAttendanceSessionsService } from './tertiary-attendance-sessions.service';
import {
  TERTIARY_ATTENDANCE_STORE_PROVIDER,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';

/**
 * Tertiary course attendance (features/feature-85). Every operation is denied
 * by TertiaryAttendanceAdmissionService (all flags off, no capability granted)
 * and the bound store still refuses every call. The separate aggregate schema
 * and lifecycle-history component do not constitute a complete adapter, so
 * neither development/test binding nor release admission is enabled here.
 */
@Module({
  controllers: [
    TertiaryAttendanceSessionsController,
    TertiaryAttendanceCaptureController,
    TertiaryAttendanceEvidenceController,
  ],
  providers: [
    TERTIARY_ATTENDANCE_FLAG_SOURCE_PROVIDER,
    TertiaryAttendanceAdmissionService,
    TertiaryAttendanceAdmissionGuard,
    TERTIARY_ATTENDANCE_STORE_PROVIDER,
    TERTIARY_ATTENDANCE_EVIDENCE_STORE_PROVIDER,
    TertiaryAttendanceSessionsService,
    TertiaryAttendanceCaptureService,
    TertiaryAttendanceEvidenceService,
  ],
  exports: [
    TertiaryAttendanceAdmissionService,
    TertiaryAttendanceAdmissionGuard,
    TertiaryAttendanceStore,
  ],
})
export class TertiaryAttendanceModule {}
