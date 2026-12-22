import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../../approver-grants/approver-grants.module';
import { SchoolNamedApprovers } from '../../../departments/school-records/school-named-approvers';
import {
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
 * Publishing asks the school-named approver grant. Drafting stays refused: no
 * drafting capability exists.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [MilestoneDefinitionController],
  providers: [
    MilestoneDefinitionService,
    {
      provide: MILESTONE_DEFINITION_DRAFTERS,
      useClass: DenyAllSchoolRecordDrafters,
    },
    SchoolNamedApprovers,
    { provide: SCHOOL_RECORD_APPROVERS, useExisting: SchoolNamedApprovers },
  ],
})
export class MilestoneDefinitionModule {}
