import { Module } from '@nestjs/common';
import { AdmissionsCapabilityGrantsModule } from './admissions-capability-grants.module';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { AdmissionsRespondentAuthorityModule } from './admissions-respondent-authority';
import { AdmissionsWithdrawalController } from './admissions-withdrawal.controller';
import { AdmissionsWithdrawalService } from './admissions-withdrawal.service';

/**
 * Application withdrawal surface (BP-APPLICATION-WITHDRAW-001). Its own module so
 * each admissions row owns one; the release guard denies the route (FR-017) and
 * the respondent authority binding denies every principal until feature 05 binds
 * a reviewed applicant authority source.
 */
@Module({
  imports: [
    AdmissionsCapabilityGrantsModule,
    AdmissionsRespondentAuthorityModule,
  ],
  controllers: [AdmissionsWithdrawalController],
  providers: [AdmissionsReleaseGuard, AdmissionsWithdrawalService],
})
export class AdmissionsWithdrawalModule {}
