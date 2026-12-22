import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  LMS_GOVERNANCE_ADMISSION,
  LMS_GOVERNANCE_APPROVERS,
  LMS_GOVERNANCE_SOURCE,
  LMS_GOVERNANCE_STORAGE,
  noGovernanceAdmission,
  noGovernanceSource,
  noGovernanceStorage,
  noNamedLmsApprovers,
} from './lms-governance.contract';
import { LMS_GOVERNANCE_STORE } from './lms-governance-store.port';
import { LmsGovernanceStore } from './lms-governance-store.service';
import { LmsGovernanceService } from './lms-governance.service';

/** No routes and no activation: owner wiring must supply admitted evidence adapters. */
@Module({
  imports: [PrismaModule],
  providers: [
    LmsGovernanceService,
    { provide: LMS_GOVERNANCE_STORE, useClass: LmsGovernanceStore },
    { provide: LMS_GOVERNANCE_ADMISSION, useValue: noGovernanceAdmission },
    { provide: LMS_GOVERNANCE_SOURCE, useValue: noGovernanceSource },
    { provide: LMS_GOVERNANCE_APPROVERS, useValue: noNamedLmsApprovers },
    { provide: LMS_GOVERNANCE_STORAGE, useValue: noGovernanceStorage },
  ],
  exports: [LmsGovernanceService],
})
export class LmsGovernanceModule {}
