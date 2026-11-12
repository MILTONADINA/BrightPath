import { Module } from '@nestjs/common';
import { ActivitiesController } from './activities.controller';
import { ActivitiesListsController } from './activities-lists.controller';
import { ActivitiesListsService } from './activities-lists.service';
import { ActivitiesParticipationController } from './activities-participation.controller';
import { ActivitiesSessionsController } from './activities-sessions.controller';
import { ActivitiesHousesController } from './activities-houses.controller';
import { ActivitiesHousePointsController } from './activities-house-points.controller';
import { ActivitiesSportsController } from './activities-sports.controller';
import { ActivitiesSportsWritesController } from './activities-sports-writes.controller';
import { ActivitiesSessionActionsController } from './activities-session-actions.controller';
import { ActivitiesEventScheduleController } from './activities-event-schedule.controller';
import { ActivitiesService } from './activities.service';
import { ActivitiesCoreService } from './activities-core.service';
import { ActivitiesParticipationService } from './activities-participation.service';
import { ActivitiesSessionsService } from './activities-sessions.service';
import { ActivitiesSportsService } from './activities-sports.service';
import { ActivitiesSportsFacadeService } from './activities-sports-facade.service';
import { ActivitiesHousesService } from './activities-houses.service';
import { ActivitiesHousePointsService } from './activities-house-points.service';
import { ActivitiesMediaService } from './activities-media.service';
import { ActivitiesRecordsService } from './activities-records.service';
import { ActivitiesEventsService } from './activities-events.service';
import { ActivitiesLeafScopeService } from './activities-leaf-scope.service';
import { ActivitiesRecordsController } from './activities-records.controller';
import { ActivitiesPublicationsController } from './activities-publications.controller';
import { ActivitiesResultsController } from './activities-results.controller';
import { ActivitiesResultsService } from './activities-results.service';
import { ActivitiesResultCorrectionService } from './activities-result-correction.service';
import { ActivitiesRecognitionService } from './activities-recognition.service';
import { ActivityOperationGuard } from './activities-operation.guard';
import { ActivityFactsReader } from './activities-facts.reader';
import { ACTIVITY_FACTS_PORT } from './activities-facts.port';
import {
  ACTIVITY_CAPABILITY_GRANTS,
  DenyAllActivityCapabilityGrants,
} from './activities-capability-grants.port';
import {
  ACTIVITY_ENABLED_OPERATIONS,
  ENABLED_ACTIVITY_OPERATIONS,
} from './activities-operations';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    // Literal GET events/participations/results must register before GET :id.
    ActivitiesListsController,
    ActivitiesController,
    ActivitiesParticipationController,
    ActivitiesSessionsController,
    ActivitiesHousesController,
    ActivitiesHousePointsController,
    ActivitiesSportsController,
    ActivitiesSportsWritesController,
    ActivitiesSessionActionsController,
    ActivitiesEventScheduleController,
    ActivitiesRecordsController,
    ActivitiesPublicationsController,
    ActivitiesResultsController,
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
    ActivitiesLeafScopeService,
    ActivitiesRecordsService,
    ActivitiesEventsService,
    ActivitiesResultsService,
    ActivitiesResultCorrectionService,
    ActivitiesRecognitionService,
    ActivitiesMediaService,
    ActivitiesListsService,
    ActivityOperationGuard,
    ActivityFactsReader,
    { provide: ACTIVITY_FACTS_PORT, useExisting: ActivityFactsReader },
    DenyAllActivityCapabilityGrants,
    {
      provide: ACTIVITY_CAPABILITY_GRANTS,
      useExisting: DenyAllActivityCapabilityGrants,
    },
    {
      provide: ACTIVITY_ENABLED_OPERATIONS,
      useValue: ENABLED_ACTIVITY_OPERATIONS,
    },
  ],
  exports: [ActivitiesService],
})
export class ActivitiesModule {}
