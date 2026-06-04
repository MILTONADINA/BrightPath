import { Module } from '@nestjs/common';
import { GdprController } from './gdpr.controller';
import { GdprMeController } from './gdpr-me.controller';
import { GdprService } from './gdpr.service';
import { GdprConsentsService } from './gdpr-consents.service';
import { GdprDataService } from './gdpr-data.service';
import { GdprErasureService } from './gdpr-erasure.service';
import { PrismaService } from '../prisma/prisma.service';
import { MedicalRecordsEncryptionService } from '../medical-records/medical-records-encryption.service';

@Module({
  controllers: [GdprController, GdprMeController],
  providers: [
    GdprService,
    GdprConsentsService,
    GdprDataService,
    GdprErasureService,
    PrismaService,
    MedicalRecordsEncryptionService,
  ],
  exports: [GdprService],
})
export class GdprModule {}
