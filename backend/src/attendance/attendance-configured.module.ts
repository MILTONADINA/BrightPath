import { Module } from '@nestjs/common';
import { AttendanceCorrectionController } from './attendance-correction.controller';
import { AttendanceCorrectionService } from './attendance-correction.service';
import { AttendanceCommitListController } from './attendance-commit-list.controller';
import { AttendanceCommitListService } from './attendance-commit-list.service';
import { AttendanceConfiguredSessionController } from './attendance-configured-session.controller';
import { AttendanceConfiguredSessionService } from './attendance-configured-session.service';
import { AttendanceConfiguredCommitController } from './attendance-configured-commit.controller';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { AttendancePolicyController } from './attendance-policy.controller';
import { AttendancePolicyService } from './attendance-policy.service';
import { AttendanceCommitReadController } from './attendance-commit-read.controller';
import { AttendanceCommitReadService } from './attendance-commit-read.service';

/**
 * Record-boundary attendance layer (features/feature-31-record-boundaries.md):
 * configured sessions, commits, policy and corrections. Lives beside the legacy
 * AttendanceModule and shares none of its write paths.
 */
@Module({
  controllers: [
    AttendanceConfiguredSessionController,
    AttendanceConfiguredCommitController,
    AttendancePolicyController,
    AttendanceCorrectionController,
    AttendanceCommitReadController,
    AttendanceCommitListController,
  ],
  providers: [
    AttendanceCommitReadService,
    AttendanceConfiguredSessionService,
    AttendanceConfiguredCommitService,
    AttendancePolicyService,
    AttendanceCorrectionService,
    AttendanceCommitListService,
  ],
})
export class AttendanceConfiguredModule {}
