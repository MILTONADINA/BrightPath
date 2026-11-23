import { Module } from '@nestjs/common';
import { StudentsModule } from '../students/students.module';
import { LearnerOnboardController } from './learner-onboard.controller';
import { LearnerOnboardService } from './learner-onboard.service';

/**
 * BP-LEARNER-ONBOARD-001: single-record learner onboarding (LB-06-F01 Path 1). The
 * learner insert reuses the canonical student sink gates exported by StudentsModule
 * (child-consent policy, tenant student seat).
 */
@Module({
  imports: [StudentsModule],
  controllers: [LearnerOnboardController],
  providers: [LearnerOnboardService],
})
export class LearnerOnboardModule {}
