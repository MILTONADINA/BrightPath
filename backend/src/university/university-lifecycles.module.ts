import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { ExaminationPoliciesModule } from './examination-policies/examination-policies.module';
import { UniversityPolicyLifecycleService } from './registration-policies/policy-lifecycle.service';
import { UniversityQualificationsService } from './qualifications/university-qualifications.service';
import { QualificationApproverPort } from './qualifications/qualification-authority.helper';
import { QualificationNamedApprover } from './university-named-approver.adapters';
import { ResearchGovernanceService } from './panels/research-governance.service';
import { ResearchGovernanceEndingService } from './panels/research-governance-ending.service';
import { ResearchGovernanceAvailabilityService } from './panels/research-governance-availability.service';
import { ResearchGovernanceQueryService } from './panels/research-governance-query.service';
import { UniversityQualificationReadsService } from './qualifications/university-qualification-reads.service';
import { UniversityQualificationDraftsService } from './qualifications/university-qualification-drafts.service';

/** One Nest module identity for the shared issuer; imports never create new grants. */
@Module({
  imports: [PrismaModule, ApproverGrantsModule, ExaminationPoliciesModule],
  providers: [
    UniversityPolicyLifecycleService,
    UniversityQualificationsService,
    ResearchGovernanceService,
    ResearchGovernanceEndingService,
    ResearchGovernanceAvailabilityService,
    ResearchGovernanceQueryService,
    UniversityQualificationReadsService,
    UniversityQualificationDraftsService,
    {
      provide: QualificationApproverPort,
      useClass: QualificationNamedApprover,
    },
  ],
  exports: [
    ExaminationPoliciesModule,
    UniversityPolicyLifecycleService,
    UniversityQualificationsService,
    ResearchGovernanceService,
    ResearchGovernanceEndingService,
    ResearchGovernanceAvailabilityService,
    ResearchGovernanceQueryService,
    UniversityQualificationReadsService,
    UniversityQualificationDraftsService,
    QualificationApproverPort,
  ],
})
export class UniversityLifecyclesModule {}
