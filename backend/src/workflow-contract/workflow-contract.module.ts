import { Module } from '@nestjs/common';
import { WorkflowAdmissionController } from './workflow-admission.controller';
import { WorkflowAdmissionService } from './workflow-admission.service';

/**
 * Feature 94 (BPB-WORKFLOW-CONTRACT) admission of workflow outcomes. The contract,
 * its guard and the transition service stay in the shared `common` module.
 */
@Module({
  controllers: [WorkflowAdmissionController],
  providers: [WorkflowAdmissionService],
})
export class WorkflowContractModule {}
