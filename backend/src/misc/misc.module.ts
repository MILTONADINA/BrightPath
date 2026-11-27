import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { FamilyRouteAdmissionMiddleware } from '../common/family-route-admission.middleware';
import { ACTIVE_RELEASE_PROFILE_PROVIDER } from '../common/active-release-profile';
import { PrismaModule } from '../prisma/prisma.module';
import { SmsModule } from '../communication/sms/sms.module';
import { EmailModule } from '../communication/email/email.module';

import { MiscEventsService } from './misc-events.service';
import { MiscEventsRsvpService } from './misc-events-rsvp.service';
import { MiscCalendarAttendeesController } from './misc-calendar-attendees.controller';
import { MiscEventsController } from './misc-events.controller';
import { MiscEventsRsvpController } from './misc-events-rsvp.controller';

import { MiscEnrollmentHistoryService } from './misc-enrollment-history.service';
import { MiscEnrollmentHistoryController } from './misc-enrollment-history.controller';
import { MiscBatchOperationsService } from './misc-batch-operations.service';
import { MiscBatchOperationsController } from './misc-batch-operations.controller';

import { MiscGuardianVerifyService } from './misc-guardian-verify.service';
import { MiscGuardianOtpDeliveryService } from './misc-guardian-otp-delivery.service';
import { MiscGuardianVerifyController } from './misc-guardian-verify.controller';

import { MiscEmailWhitelistService } from './misc-email-whitelist.service';
import { MiscContractOverridesService } from './misc-contract-overrides.service';
import { MiscAdminController } from './misc-admin.controller';

import { MiscErrorLogsService } from './misc-error-logs.service';
import { MiscIpWhitelistService } from './misc-ip-whitelist.service';
import { MiscSecurityController } from './misc-security.controller';

import { MiscSmsTemplatesService } from './misc-sms-templates.service';
import { MiscSmsTemplatesController } from './misc-sms-templates.controller';

import { MiscHouseholdStudentsService } from './misc-household-students.service';
import { MiscHouseholdStudentsController } from './misc-household-students.controller';

import { MiscTvetEquipmentService } from './misc-tvet-equipment.service';
import { MiscTvetEquipmentController } from './misc-tvet-equipment.controller';

import { MiscCourseUnitsImportService } from './misc-course-units-import.service';
import { MiscImportsController } from './misc-imports.controller';
import { MiscStaffImportReadService } from './misc-staff-import-read.service';
import { MiscStaffImportWriteService } from './misc-staff-import-write.service';
import { MiscStaffImportController } from './misc-staff-import.controller';
import { MiscStaffClassTeacherController } from './misc-staff-class-teacher.controller';

import { MiscAuthOtpService } from './misc-auth-otp.service';
import { MiscAuthOtpChallengeService } from './misc-auth-otp-challenge.service';
import { MiscAuthOtpController } from './misc-auth-otp.controller';

/**
 * MiscModule — backs the "misc" subsystem gap-list: calendar event attendees /
 * reminders, class-placement enrollment history, batch operations, guardian OTP
 * verification, email/IP/contract-override admin, security error logs, SMS
 * templates, household<->student linking, TVET equipment + maintenance, course
 * unit import, and auth OTP phone verification. All routes are tenant-scoped via
 * the caller's JWT (tenant resolved inside each service from profiles).
 */
@Module({
  imports: [PrismaModule, SmsModule, EmailModule],
  controllers: [
    MiscCalendarAttendeesController,
    MiscEventsController,
    MiscEventsRsvpController,
    MiscEnrollmentHistoryController,
    MiscBatchOperationsController,
    MiscGuardianVerifyController,
    MiscAdminController,
    MiscSecurityController,
    MiscSmsTemplatesController,
    MiscHouseholdStudentsController,
    MiscTvetEquipmentController,
    MiscImportsController,
    MiscStaffImportController,
    MiscStaffClassTeacherController,
    MiscAuthOtpController,
  ],
  providers: [
    MiscEventsService,
    MiscEventsRsvpService,
    MiscEnrollmentHistoryService,
    MiscBatchOperationsService,
    MiscGuardianVerifyService,
    MiscGuardianOtpDeliveryService,
    MiscEmailWhitelistService,
    MiscContractOverridesService,
    MiscErrorLogsService,
    MiscIpWhitelistService,
    MiscSmsTemplatesService,
    MiscHouseholdStudentsService,
    MiscTvetEquipmentService,
    MiscCourseUnitsImportService,
    MiscStaffImportReadService,
    MiscStaffImportWriteService,
    MiscAuthOtpService,
    MiscAuthOtpChallengeService,
    ACTIVE_RELEASE_PROFILE_PROVIDER,
    FamilyRouteAdmissionMiddleware,
  ],
})
export class MiscModule implements NestModule {
  /** Feature 61 FR-003 / US-61.1: BP-TERTIARY family admission, every route and method, fail-closed. */
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(FamilyRouteAdmissionMiddleware)
      .forRoutes(MiscTvetEquipmentController);
  }
}
