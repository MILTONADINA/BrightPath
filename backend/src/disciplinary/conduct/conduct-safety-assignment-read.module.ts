import { Module } from '@nestjs/common';
import { ConductAssignmentReadController } from './conduct-assignment-read.controller';
import { ConductAssignmentReadService } from './conduct-assignment-read.service';
import { ConductAssignmentController } from './conduct-assignment.controller';
import { ConductAssignmentService } from './conduct-assignment.service';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { PrismaModule } from '../../prisma/prisma.module';
import { ConductAuthorityReadController } from './conduct-authority-read.controller';
import { ConductAuthorityReadService } from './conduct-authority-read.service';
import { ConductSafetyAssignmentReadController } from './conduct-safety-assignment-read.controller';
import { ConductSafetyAssignmentReadService } from './conduct-safety-assignment-read.service';

@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [
    ConductAssignmentController,
    ConductAssignmentReadController,
    ConductSafetyAssignmentReadController,
    ConductAuthorityReadController,
  ],
  providers: [
    ActingSchoolCapabilities,
    ConductAssignmentService,
    ConductAssignmentReadService,
    ConductSafetyAssignmentReadService,
    ConductAuthorityReadService,
  ],
})
export class ConductSafetyAssignmentReadModule {}
