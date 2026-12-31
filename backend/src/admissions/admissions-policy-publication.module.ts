import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { AuditService } from '../audit/audit.service';
import { PrismaModule } from '../prisma/prisma.module';
import { ADMISSIONS_AUDIT_WRITER } from './admissions-audit-writer.port';
import { AdmissionsPolicyPublicationService } from './admissions-policy-publication.service';
import { AdmissionsPublicationAuthorshipService } from './admissions-publication-authorship.service';

@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  providers: [
    { provide: ADMISSIONS_AUDIT_WRITER, useExisting: AuditService },
    AdmissionsPolicyPublicationService,
    AdmissionsPublicationAuthorshipService,
  ],
  exports: [
    AdmissionsPolicyPublicationService,
    AdmissionsPublicationAuthorshipService,
  ],
})
export class AdmissionsPolicyPublicationModule {}
