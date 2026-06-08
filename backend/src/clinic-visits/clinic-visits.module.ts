import { Module } from '@nestjs/common';
import { ClinicVisitsService } from './clinic-visits.service';
import { ClinicVisitsController } from './clinic-visits.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ClinicVisitsController],
  providers: [ClinicVisitsService],
  exports: [ClinicVisitsService],
})
export class ClinicVisitsModule {}
