import { Module, Global } from '@nestjs/common';
import { AuditService } from './audit.service';
import { AuditSearchService } from './audit-search.service';
import { AuditController } from './audit.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { SecurityAuditController } from './security-audit.controller';
import { AuditVerifyController } from './audit-verify.controller';
import { AuditAccessGrantsController } from './audit-access-grants.controller';
import { AuditIntegrityCronController } from './audit-integrity-cron.controller';
import { AuditExportService } from './audit-export.service';
import { AuditVerifyService } from './audit-verify.service';
import { AuditAccessGrantService } from './audit-access-grant.service';
import { AuditIntegrityAlertService } from './audit-integrity-alert.service';
import { AuditDisclosureGuard } from './audit-disclosure.guard';
import {
  AUDIT_CHECKPOINT_MIRROR,
  AUDIT_CHECKPOINT_SIGNER,
  unavailableAuditCheckpointMirror,
  unavailableAuditCheckpointSigner,
} from './audit-checkpoint.port';
import {
  SECURITY_AUDIT_CAPABILITY_SOURCE,
  deniedByDefaultSecurityAuditCapabilities,
} from '../common/capabilities/security-audit.capabilities';

@Global()
@Module({
  imports: [PrismaModule],
  controllers: [
    AuditController,
    SecurityAuditController,
    AuditVerifyController,
    AuditAccessGrantsController,
    // FR-008 scheduled integrity pass (Vercel Cron, CRON_SECRET).
    AuditIntegrityCronController,
  ],
  providers: [
    AuditService,
    AuditSearchService,
    AuditExportService,
    AuditVerifyService,
    AuditAccessGrantService,
    AuditIntegrityAlertService,
    AuditDisclosureGuard,
    // Feature 78: custody and capability grants fail closed until provisioned.
    { provide: AUDIT_CHECKPOINT_SIGNER, useValue: unavailableAuditCheckpointSigner },
    { provide: AUDIT_CHECKPOINT_MIRROR, useValue: unavailableAuditCheckpointMirror },
    {
      provide: SECURITY_AUDIT_CAPABILITY_SOURCE,
      useValue: deniedByDefaultSecurityAuditCapabilities,
    },
  ],
  exports: [AuditService, AuditDisclosureGuard, SECURITY_AUDIT_CAPABILITY_SOURCE],
})
export class AuditModule {}
