import { Module } from '@nestjs/common';
import {
  TERTIARY_ATTENDANCE_FLAG_SOURCE_PROVIDER,
  TertiaryAttendanceAdmissionGuard,
  TertiaryAttendanceAdmissionService,
} from './tertiary-attendance-admission.service';
import { TertiaryAttendanceCaptureController } from './tertiary-attendance-capture.controller';
import { TertiaryAttendanceCaptureService } from './tertiary-attendance-capture.service';
import { TertiaryAttendanceEvidenceController } from './tertiary-attendance-evidence.controller';
import { TertiaryAttendanceEvidenceService } from './tertiary-attendance-evidence.service';
import {
  TERTIARY_ATTENDANCE_EVIDENCE_STORE_PROVIDER,
  TERTIARY_ATTENDANCE_STORE_PROVIDER,
} from './tertiary-attendance-runtime.helper';
import { TertiaryAttendanceSessionsController } from './tertiary-attendance-sessions.controller';
import { TertiaryAttendanceSessionsService } from './tertiary-attendance-sessions.service';
import { TertiaryAttendanceStore } from './tertiary-attendance-store.port';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { SchoolNamedAttendanceApprovers } from './school-named-attendance-approvers';
import { AttendanceNamedApprovers } from './tertiary-attendance-policy.helper';

/**
 * Tertiary course attendance (features/feature-85). Every operation is denied
 * by TertiaryAttendanceAdmissionService (all flags off, no capability granted).
 * The persistence adapter is bound in development and test runtimes only; a
 * release runtime keeps the providers that refuse every call.
 */
@Module({
  imports: [ApproverGrantsModule],
  controllers: [
    TertiaryAttendanceSessionsController,
    TertiaryAttendanceCaptureController,
    TertiaryAttendanceEvidenceController,
  ],
  providers: [
    // Only a person the school named for the family approves.
    {
      provide: AttendanceNamedApprovers,
      useClass: SchoolNamedAttendanceApprovers,
    },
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
