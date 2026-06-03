import { Module } from '@nestjs/common';
import { MedicalRecordsService } from './medical-records.service';
import { MedicalRecordsEncryptionService } from './medical-records-encryption.service';
import { MedicalRecordsController } from './medical-records.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [MedicalRecordsController],
  providers: [MedicalRecordsService, MedicalRecordsEncryptionService],
  exports: [MedicalRecordsService],
})
export class MedicalRecordsModule {}
