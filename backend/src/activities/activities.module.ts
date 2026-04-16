import { Module } from '@nestjs/common';
import { ActivitiesController } from './activities.controller';
import { ActivitiesService } from './activities.service';
import { ActivitiesCoreService } from './activities-core.service';
import { ActivitiesParticipationService } from './activities-participation.service';
import { ActivitiesSessionsService } from './activities-sessions.service';
import { ActivitiesSportsService } from './activities-sports.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ActivitiesController],
  providers: [
    ActivitiesService,
    ActivitiesCoreService,
    ActivitiesParticipationService,
    ActivitiesSessionsService,
    ActivitiesSportsService,
  ],
  exports: [ActivitiesService],
})
export class ActivitiesModule {}
