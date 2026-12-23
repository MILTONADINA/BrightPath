import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { ExaminationPoliciesService } from './examination-policies.service';
import { PolicyApproverPort } from './policy-approver.port';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { ResearchPolicyNamedApprover } from '../university-named-approver.adapters';

@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  providers: [
    ExaminationPoliciesService,
    { provide: PolicyApproverPort, useClass: ResearchPolicyNamedApprover },
  ],
  exports: [ExaminationPoliciesService, PolicyApproverPort],
})
export class ExaminationPoliciesModule {}
