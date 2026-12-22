import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { ExaminationPoliciesService } from './examination-policies.service';
import {
  PolicyApproverPort,
  RefusingPolicyApprover,
} from './policy-approver.port';

@Module({
  imports: [PrismaModule],
  providers: [
    ExaminationPoliciesService,
    { provide: PolicyApproverPort, useClass: RefusingPolicyApprover },
  ],
  exports: [ExaminationPoliciesService, PolicyApproverPort],
})
export class ExaminationPoliciesModule {}
