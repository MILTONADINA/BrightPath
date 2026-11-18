import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { EncryptionService } from '../common/encryption.service';
import { HealthProfileController } from './health-profile.controller';
import { HealthProfileService } from './health-profile.service';
import {
  HEALTH_CLINICAL_READ_PORT,
  UnconfiguredHealthClinicalRead,
} from './health-clinical-read.port';

/**
 * HealthModule — student-facing health aggregation endpoints (distinct from the
 * system health-check controllers under src/common). Owns the /health/students
 * profile route consumed by the portal's getStudentHealthProfile().
 */
@Module({
  imports: [PrismaModule],
  controllers: [HealthProfileController],
  providers: [
    HealthProfileService,
    EncryptionService,
    {
      provide: HEALTH_CLINICAL_READ_PORT,
      useClass: UnconfiguredHealthClinicalRead,
    },
  ],
})
export class HealthModule {}
