import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import { JobRetentionPoliciesController } from './governed-job-retention.controller';
import { JobRetentionPoliciesService } from './governed-job-retention.service';

/** Feature 55 GR-06. PLATFORM_OPERATOR_AUTHORITY is deliberately unbound. */
@Module({
  imports: [PrismaModule],
  controllers: [JobRetentionPoliciesController],
  providers: [GovernedRecords, JobRetentionPoliciesService],
})
export class JobRetentionPoliciesModule {}
