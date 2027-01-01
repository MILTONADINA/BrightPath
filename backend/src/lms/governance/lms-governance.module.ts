import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { LmsGovernanceController } from './lms-governance.controller';
import { LmsGovernanceGuard } from './lms-governance.guard';
import { LmsGovernanceService } from './lms-governance.service';

@Module({
  imports: [PrismaModule],
  controllers: [LmsGovernanceController],
  providers: [LmsGovernanceGuard, LmsGovernanceService],
})
export class LmsGovernanceModule {}
