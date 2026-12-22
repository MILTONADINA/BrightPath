import { Module } from '@nestjs/common';
import {
  DenyAllSchoolRecordApprovers,
  DenyAllSchoolRecordDrafters,
  SCHOOL_RECORD_APPROVERS,
} from '../../../departments/school-records/school-record.types';
import { PrismaModule } from '../../../prisma/prisma.module';
import { MilestoneDefinitionController } from './milestone-definition.controller';
import {
  MILESTONE_DEFINITION_DRAFTERS,
  MilestoneDefinitionService,
} from './milestone-definition.service';

/**
 * Not imported by the application module yet (registration has one owner).
 * Deny-by-default: no drafting capability exists and no approver is bound.
 */
@Module({
  imports: [PrismaModule],
  controllers: [MilestoneDefinitionController],
  providers: [
    MilestoneDefinitionService,
    {
      provide: MILESTONE_DEFINITION_DRAFTERS,
      useClass: DenyAllSchoolRecordDrafters,
    },
    {
      provide: SCHOOL_RECORD_APPROVERS,
      useClass: DenyAllSchoolRecordApprovers,
    },
  ],
})
export class MilestoneDefinitionModule {}
