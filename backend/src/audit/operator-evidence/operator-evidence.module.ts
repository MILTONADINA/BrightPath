import { Module } from '@nestjs/common';
import { RoleGrantsModule } from '../../auth/role-grants/role-grants.module';
import { CohortProfilesModule } from '../../cohort-profiles/cohort-profiles.module';
import { AuditModule } from '../audit.module';
import { OperatorEvidenceGuard } from './operator-evidence.guard';
import { OperatorEvidenceController } from './operator-evidence.controller';
import { OperatorEvidenceService } from './operator-evidence.service';

/**
 * Feature 55 US-55.5: operation evidence for the rostered platform operator,
 * on the same roster duty, grant and step-up as the other operator screens.
 */
@Module({
  imports: [AuditModule, CohortProfilesModule, RoleGrantsModule],
  controllers: [OperatorEvidenceController],
  providers: [OperatorEvidenceGuard, OperatorEvidenceService],
})
export class OperatorEvidenceModule {}
