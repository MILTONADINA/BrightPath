import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import {
  TERTIARY_ATTENDANCE_FLAG_SOURCE_PROVIDER,
  TertiaryAttendanceAdmissionService,
} from './tertiary-attendance-admission.service';
import { TertiaryAttendanceAdmissionGuard } from './tertiary-attendance-admission.guard';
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
 * Tertiary course attendance (features/feature-85). Admission is by stored
 * school grant, in a runtime not release-restricted. The store ports still
 * refuse every call: the tables have not landed (BP-BLUEPRINT-0520-001).
 */
@Module({
  imports: [PrismaModule],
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
