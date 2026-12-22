import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { DepartmentCapabilityDrafters } from './department-capability.drafters';
import { DepartmentMembershipController } from './department-membership.controller';
import { DepartmentMembershipService } from './department-membership.service';
import {
  DenyAllSchoolRecordApprovers,
  SCHOOL_RECORD_APPROVERS,
} from './school-record.types';

/**
 * Not imported by the application module yet (registration has one owner).
 * Deny-by-default: no approver source and no capability grant source is bound.
 */
@Module({
  imports: [PrismaModule],
  controllers: [DepartmentMembershipController],
  providers: [
    DepartmentMembershipService,
    DepartmentCapabilityDrafters,
    {
      provide: SCHOOL_RECORD_APPROVERS,
      useClass: DenyAllSchoolRecordApprovers,
    },
  ],
})
export class DepartmentMembershipModule {}
