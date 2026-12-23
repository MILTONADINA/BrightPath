import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AdmissionsPolicyPublicationService } from './admissions-policy-publication.service';
import { AdmissionsPublicationAuthorshipService } from './admissions-publication-authorship.service';

@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  providers: [
    AdmissionsPolicyPublicationService,
    AdmissionsPublicationAuthorshipService,
  ],
  exports: [
    AdmissionsPolicyPublicationService,
    AdmissionsPublicationAuthorshipService,
  ],
})
export class AdmissionsPolicyPublicationModule {}
