import { Module } from '@nestjs/common';
import { TimetableController } from './timetable.controller';
import { TimetableEntriesController } from './timetable-entries.controller';
import { TimetableTeacherAssignmentController } from './timetable-teacher-assignment.controller';
import { TimetableEntriesCrudController } from './timetable-entries-crud.controller';
import { TimetableStudentController } from './timetable-student.controller';
import { TimetableService } from './timetable.service';
import { TimetableEntriesService } from './timetable-entries.service';
import { TimetableSchedulesService } from './timetable-schedules.service';
import { TimetableStudentService } from './timetable-student.service';
import { TimetableStatsService } from './timetable-stats.service';
import { TimetableActivationService } from './timetable-activation.service';
import { PrismaModule } from '../prisma/prisma.module';
import {
  TIMETABLE_CAPABILITY_GRANTS_DENY_ALL,
  TIMETABLE_CAPABILITY_GRANTS_TOKEN,
} from '../common/capabilities/timetable.capabilities';
import { TimetableCapabilityGuard } from './timetable-capability.guard';
import { TimetableVersionDraftController } from './timetable-version-draft.controller';
import { TimetableVersionDraftService } from './timetable-version-draft.service';
import { TimetableVersionExceptionController } from './timetable-version-exception.controller';
import { TimetableVersionExceptionService } from './timetable-version-exception.service';
import { TimetableVersionListController } from './timetable-version-list.controller';
import { TimetableVersionListService } from './timetable-version-list.service';
import { TimetableVersionPolicyController } from './timetable-version-policy.controller';
import { TimetableVersionPolicyService } from './timetable-version-policy.service';
import { TimetableVersionProjectionService } from './timetable-version-projection.service';
import { TimetableVersionPublishController } from './timetable-version-publish.controller';
import { TimetableVersionPublishService } from './timetable-version-publish.service';
import { TimetableVersionUtilizationService } from './timetable-version-utilization.service';
import { TimetableVersionViewController } from './timetable-version-view.controller';
import { TimetableVersionViewService } from './timetable-version-view.service';
import { TimetableVersionWithdrawController } from './timetable-version-withdraw.controller';
import { TimetableVersionWithdrawService } from './timetable-version-withdraw.service';
import { TimetableOptionsController } from './timetable-options.controller';
import { TimetableOfferingOptionsController } from './timetable-offering-options.controller';
import { TimetableOptionsService } from './timetable-options.service';
import { TimetableLifecycleController } from './timetable-lifecycle.controller';
import { TimetableEntryDeletionController } from './timetable-entry-deletion.controller';
import { TimetableEntryReplacementController } from './timetable-entry-replacement.controller';
import { TimetableEntryReplacementService } from './timetable-entry-replacement.service';

@Module({
  imports: [PrismaModule],
  // Order matters: the entries controllers expose STATIC `timetables/entries`
  // routes that must be registered BEFORE TimetableController's catch-all
  // `@Get(':id')` — otherwise Express matches `/timetables/entries` against
  // `:id` and ParseUUIDPipe 400s ("uuid is expected").
  controllers: [
    // Static `timetables/current|utilization|drafts|policies|versions` routes precede
    // TimetableController's catch-all `:id`.
    TimetableVersionViewController,
    TimetableVersionDraftController,
    TimetableVersionPublishController,
    TimetableVersionWithdrawController,
    TimetableVersionExceptionController,
    TimetableVersionListController,
    TimetableVersionPolicyController,
    TimetableOptionsController,
    TimetableOfferingOptionsController,
    TimetableEntryReplacementController,
    TimetableEntryDeletionController,
    TimetableEntriesCrudController,
    TimetableEntriesController,
    TimetableTeacherAssignmentController,
    TimetableStudentController,
    TimetableLifecycleController,
    TimetableController,
  ],
  providers: [
    // OWNER-GRANT-001 is undecided: no assignment holds any timetable capability.
    {
      provide: TIMETABLE_CAPABILITY_GRANTS_TOKEN,
      useValue: TIMETABLE_CAPABILITY_GRANTS_DENY_ALL,
    },
    TimetableCapabilityGuard,
    TimetableVersionDraftService,
    TimetableVersionExceptionService,
    TimetableVersionListService,
    TimetableVersionPolicyService,
    TimetableVersionProjectionService,
    TimetableVersionPublishService,
    TimetableVersionUtilizationService,
    TimetableVersionViewService,
    TimetableVersionWithdrawService,
    TimetableService,
    TimetableEntriesService,
    TimetableSchedulesService,
    TimetableStudentService,
    TimetableStatsService,
    TimetableActivationService,
    TimetableOptionsService,
    TimetableEntryReplacementService,
  ],
  exports: [TimetableService],
})
export class TimetableModule {}
