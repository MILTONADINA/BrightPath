import { Module } from '@nestjs/common';
import { AdmissionsCapabilityGrantsModule } from './admissions-capability-grants.module';
import { AdmissionsCapacityController } from './admissions-capacity.controller';
import { AdmissionsCapacityService } from './admissions-capacity.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';

/**
 * Capacity reservation surface (BP-ADMISSION-CAPACITY-RESERVE-001, FR-005). The
 * same release guard denies every route here while the profile does not admit it.
 */
@Module({
  imports: [AdmissionsCapabilityGrantsModule],
  controllers: [AdmissionsCapacityController],
  providers: [AdmissionsReleaseGuard, AdmissionsCapacityService],
})
export class AdmissionsCapacityModule {}
