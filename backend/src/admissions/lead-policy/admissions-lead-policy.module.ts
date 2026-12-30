import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { AdmissionsLeadPolicyController } from './admissions-lead-policy.controller';
import { AdmissionsLeadPolicyService } from './admissions-lead-policy.service';

/** J121: the lifecycle of admission_lead_policies (feature 04 LP-1). */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [AdmissionsLeadPolicyController],
  providers: [AdmissionsLeadPolicyService],
})
export class AdmissionsLeadPolicyModule {}
