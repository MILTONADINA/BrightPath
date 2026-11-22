import { Module } from '@nestjs/common';
import { LearnerOnboardController } from './learner-onboard.controller';
import { LearnerOnboardService } from './learner-onboard.service';

/** BP-LEARNER-ONBOARD-001: single-record learner onboarding (LB-06-F01 Path 1). */
@Module({
  controllers: [LearnerOnboardController],
  providers: [LearnerOnboardService],
})
export class LearnerOnboardModule {}
