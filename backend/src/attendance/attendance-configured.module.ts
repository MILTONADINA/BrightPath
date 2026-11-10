import { Module } from '@nestjs/common';
import { AttendanceConfiguredSessionController } from './attendance-configured-session.controller';
import { AttendanceConfiguredSessionService } from './attendance-configured-session.service';

/**
 * Record-boundary attendance layer (features/feature-31-record-boundaries.md):
 * configured sessions, commits, policy and corrections. Lives beside the legacy
 * AttendanceModule and shares none of its write paths.
 */
@Module({
  controllers: [AttendanceConfiguredSessionController],
  providers: [AttendanceConfiguredSessionService],
})
export class AttendanceConfiguredModule {}
