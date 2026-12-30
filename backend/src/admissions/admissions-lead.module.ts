import { Module } from '@nestjs/common';
import { ProductAnalyticsGateModule } from '../analytics/product-analytics-gate.module';
import { AdmissionsLeadPolicyModule } from './lead-policy/admissions-lead-policy.module';
import { AdmissionsCapabilityGrantsModule } from './admissions-capability-grants.module';
import { AdmissionsLeadController } from './admissions-lead.controller';
import { AdmissionsLeadConversionService } from './admissions-lead-conversion.service';
import { AdmissionsLeadFollowUpService } from './admissions-lead-followup.service';
import {
  ADMISSIONS_LEAD_INTAKE_TARGET,
  NoAdmissionsLeadIntakeTarget,
} from './admissions-lead-intake-target';
import { AdmissionsLeadIntakeService } from './admissions-lead-intake.service';
import { AdmissionsLeadPublicController } from './admissions-lead-public.controller';
import { AdmissionsLeadQueryService } from './admissions-lead-query.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';

/**
 * Lead surface (BP-LEAD-CAPTURE-001, BP-LEAD-FOLLOWUP-001,
 * BP-LEAD-CONVERSION-IDENTITY-001). The release guard denies every route here while
 * FIRST_SCHOOL_PORTAL_V1 does not admit it; the intake target is the deny-all default
 * until a reviewed purpose-to-school mapping is bound.
 */
@Module({
  imports: [
    AdmissionsCapabilityGrantsModule,
    ProductAnalyticsGateModule,
    AdmissionsLeadPolicyModule,
  ],
  controllers: [AdmissionsLeadPublicController, AdmissionsLeadController],
  providers: [
    AdmissionsReleaseGuard,
    AdmissionsLeadIntakeService,
    AdmissionsLeadFollowUpService,
    AdmissionsLeadConversionService,
    AdmissionsLeadQueryService,
    {
      provide: ADMISSIONS_LEAD_INTAKE_TARGET,
      useClass: NoAdmissionsLeadIntakeTarget,
    },
  ],
  exports: [AdmissionsLeadIntakeService],
})
export class AdmissionsLeadModule {}
