import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ClinicalScreeningController } from './clinical-screening.controller';
import { ClinicalScreeningService } from './clinical-screening.service';
import {
  SCREENING_CONSENT_PORT,
  SCREENING_PROTOCOL_PORT,
  UnconfiguredScreeningConsent,
  UnconfiguredScreeningProtocols,
} from './clinical-screening.ports';

@Module({
  imports: [PrismaModule],
  controllers: [ClinicalScreeningController],
  providers: [
    ClinicalScreeningService,
    { provide: SCREENING_CONSENT_PORT, useClass: UnconfiguredScreeningConsent },
    {
      provide: SCREENING_PROTOCOL_PORT,
      useClass: UnconfiguredScreeningProtocols,
    },
  ],
  exports: [ClinicalScreeningService],
})
export class ClinicalScreeningModule {}
