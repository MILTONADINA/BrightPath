import { Module } from '@nestjs/common';
import { ApiProviderObservabilityCapabilityGuard } from '../audit/api-provider-observability-capability.guard';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../auth/role-grants/authority-source.ports';
import { PrismaOperatorRosterMark } from '../auth/role-grants/operator-roster-mark.store';
import { InstalledOperatorRosterSource } from '../auth/role-grants/operator-roster.source';
import { WorkflowAdmissionController } from './workflow-admission.controller';
import { WorkflowAdmissionService } from './workflow-admission.service';
import { WorkflowOperatorReadsController } from './workflow-operator-reads.controller';

/**
 * Feature 94 (BPB-WORKFLOW-CONTRACT) admission of workflow outcomes. The contract,
 * its guard and the transition service stay in the shared `common` module.
 */
@Module({
  controllers: [WorkflowAdmissionController, WorkflowOperatorReadsController],
  providers: [
    WorkflowAdmissionService,
    ApiProviderObservabilityCapabilityGuard,
    {
      provide: OPERATOR_ROSTER_SOURCE,
      useClass: InstalledOperatorRosterSource,
    },
    { provide: OPERATOR_ROSTER_MARK, useClass: PrismaOperatorRosterMark },
  ],
})
export class WorkflowContractModule {}
