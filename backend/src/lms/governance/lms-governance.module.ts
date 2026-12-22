import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { LmsApproverBindingsModule } from '../lms-approver-bindings.module';
import { LmsLifecycleApprovers } from '../lms-lifecycle-approvers';
import {
  LMS_GOVERNANCE_ADMISSION,
  LMS_GOVERNANCE_APPROVERS,
  LMS_GOVERNANCE_SOURCE,
  LMS_GOVERNANCE_STORAGE,
  noGovernanceAdmission,
  noGovernanceSource,
  noGovernanceStorage,
} from './lms-governance.contract';
import { LMS_GOVERNANCE_STORE } from './lms-governance-store.port';
import { LmsGovernanceStore } from './lms-governance-store.service';
import { LmsGovernanceService } from './lms-governance.service';

/** No routes and no activation: owner wiring must supply admitted evidence adapters. */
@Module({
  imports: [PrismaModule, LmsApproverBindingsModule],
  providers: [
    LmsGovernanceService,
    { provide: LMS_GOVERNANCE_STORE, useClass: LmsGovernanceStore },
    { provide: LMS_GOVERNANCE_ADMISSION, useValue: noGovernanceAdmission },
    { provide: LMS_GOVERNANCE_SOURCE, useValue: noGovernanceSource },
    { provide: LMS_GOVERNANCE_APPROVERS, useExisting: LmsLifecycleApprovers },
    { provide: LMS_GOVERNANCE_STORAGE, useValue: noGovernanceStorage },
  ],
  exports: [LmsGovernanceService],
})
export class LmsGovernanceModule {}
