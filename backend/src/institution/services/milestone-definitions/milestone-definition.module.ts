import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../../approver-grants/approver-grants.module';
import { SchoolNamedApprovers } from '../../../departments/school-records/school-named-approvers';
import { SCHOOL_RECORD_APPROVERS } from '../../../departments/school-records/school-record.types';
import { ActingSchoolCapabilities } from '../../../auth/role-grants/acting-school-capability.helper';
import { actingSchoolDrafters } from '../../../auth/role-grants/acting-school-drafting.sources';
import { PrismaModule } from '../../../prisma/prisma.module';
import { MilestoneDefinitionController } from './milestone-definition.controller';
import {
  MILESTONE_DEFINITION_DRAFTERS,
  MilestoneDefinitionService,
} from './milestone-definition.service';

/**
 * The application takes it through wiring/wave-a1.wiring.module.ts.
 * Publishing asks the school-named approver grant. Drafting asks the stored
 * `institution.milestone_definition.version.draft` grant at
 * the acting school (SR-009).
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [MilestoneDefinitionController],
  providers: [
    MilestoneDefinitionService,
    ActingSchoolCapabilities,
    actingSchoolDrafters(
      MILESTONE_DEFINITION_DRAFTERS,
      'institution.milestone_definition.version.draft',
    ),
    SchoolNamedApprovers,
    { provide: SCHOOL_RECORD_APPROVERS, useExisting: SchoolNamedApprovers },
  ],
})
export class MilestoneDefinitionModule {}
