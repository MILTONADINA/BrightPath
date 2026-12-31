import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { LmsApproverBindingsModule } from '../lms-approver-bindings.module';
import { LmsLifecycleApprovers } from '../lms-lifecycle-approvers';
import { governanceReservationPolicy } from '../lms-reservation-policy';
import {
  LMS_GOVERNANCE_ADMISSION,
  LMS_GOVERNANCE_APPROVERS,
  LMS_GOVERNANCE_SOURCE,
  LMS_GOVERNANCE_STORAGE,
  noGovernanceAdmission,
  noGovernanceSource,
} from './lms-governance.contract';
import { LMS_GOVERNANCE_STORE } from './lms-governance-store.port';
import { LmsGovernanceStore } from './lms-governance-store.service';
import { LmsGovernanceService } from './lms-governance.service';
import { LmsGovernanceController } from './lms-governance.controller';
import { LmsGovernanceReads } from './lms-governance-reads.service';

/** Routes exist but nothing is activated: owner wiring must supply admitted evidence adapters. */
@Module({
  imports: [PrismaModule, LmsApproverBindingsModule],
  controllers: [LmsGovernanceController],
  providers: [
    LmsGovernanceService,
    LmsGovernanceReads,
    { provide: LMS_GOVERNANCE_STORE, useClass: LmsGovernanceStore },
    { provide: LMS_GOVERNANCE_ADMISSION, useValue: noGovernanceAdmission },
    { provide: LMS_GOVERNANCE_SOURCE, useValue: noGovernanceSource },
    { provide: LMS_GOVERNANCE_APPROVERS, useExisting: LmsLifecycleApprovers },
    { provide: LMS_GOVERNANCE_STORAGE, useValue: governanceReservationPolicy },
  ],
  exports: [LmsGovernanceService],
})
export class LmsGovernanceModule {}
