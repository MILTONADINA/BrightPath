import { Module } from '@nestjs/common';
import { ActivitiesController } from './activities.controller';
import { ActivitiesParticipationController } from './activities-participation.controller';
import { ActivitiesSessionsController } from './activities-sessions.controller';
import { ActivitiesHousesController } from './activities-houses.controller';
import { ActivitiesHousePointsController } from './activities-house-points.controller';
import { ActivitiesSportsController } from './activities-sports.controller';
import { ActivitiesService } from './activities.service';
import { ActivitiesCoreService } from './activities-core.service';
import { ActivitiesParticipationService } from './activities-participation.service';
import { ActivitiesSessionsService } from './activities-sessions.service';
import { ActivitiesSportsService } from './activities-sports.service';
import { ActivitiesSportsFacadeService } from './activities-sports-facade.service';
import { ActivitiesHousesService } from './activities-houses.service';
import { ActivitiesHousePointsService } from './activities-house-points.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    ActivitiesController,
    ActivitiesParticipationController,
    ActivitiesSessionsController,
    ActivitiesHousesController,
    ActivitiesHousePointsController,
    ActivitiesSportsController,
  ],
  providers: [
    ActivitiesService,
    ActivitiesCoreService,
    ActivitiesParticipationService,
    ActivitiesSessionsService,
    ActivitiesSportsService,
    ActivitiesSportsFacadeService,
    ActivitiesHousesService,
    ActivitiesHousePointsService,
  ],
  exports: [ActivitiesService],
})
export class ActivitiesModule {}
