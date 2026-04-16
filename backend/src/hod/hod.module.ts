import { Module } from '@nestjs/common';
import { HodController } from './hod.controller';
import { HodDelegationsController } from './hod-delegations.controller';
import { HodService } from './hod.service';
import { HodGradesService } from './hod-grades.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [HodController, HodDelegationsController],
  providers: [HodService, HodGradesService],
  exports: [HodService],
})
export class HodModule {}
