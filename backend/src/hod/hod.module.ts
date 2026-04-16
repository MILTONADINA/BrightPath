import { Module } from '@nestjs/common';
import { HodController } from './hod.controller';
import { HodService } from './hod.service';
import { HodGradesService } from './hod-grades.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [HodController],
  providers: [HodService, HodGradesService],
  exports: [HodService],
})
export class HodModule {}
