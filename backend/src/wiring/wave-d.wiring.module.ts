import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { DutyConflictsModule } from '../auth/duty-conflicts/duty-conflicts.module';
import { CohortProfilesModule } from '../cohort-profiles/cohort-profiles.module';
import { CommAudienceModule } from '../communication/audiences/comm-audience.module';
import { CommQuietHoursPolicyModule } from '../communication/quiet-hours-policy/comm-quiet-hours-policy.module';
import { ReleaseEvidenceModule } from '../security/release-evidence/release-evidence.module';

/**
 * Every module of wave d, connected in one place. Mounting is not enabling:
 * each route is catalogued DISABLED, and each approver, producer and capability
 * port refuses until an owner act binds it.
 */
@Module({
  imports: [
    ApproverGrantsModule,
    DutyConflictsModule,
    ReleaseEvidenceModule,
    CommAudienceModule,
    CommQuietHoursPolicyModule,
    CohortProfilesModule,
  ],
})
export class WaveDWiringModule {}
