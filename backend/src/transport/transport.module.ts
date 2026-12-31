import { Module } from '@nestjs/common';
import { TransportController } from './transport.controller';
import { TransportDriversController } from './transport-drivers.controller';
import { TransportRoutesController } from './transport-routes.controller';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportAssignmentsController } from './transport-assignments.controller';
import { TransportStudentAssignmentsController } from './transport-student-assignments.controller';
import { TransportOfficerStatsController } from './transport-officer-stats.controller';
import { TransportTripsController } from './transport-trips.controller';
import { TransportFuelController } from './transport-fuel.controller';
import { TransportService } from './transport.service';
import { TransportOfficerStatsService } from './transport-officer-stats.service';
import { TransportTripsService } from './transport-trips.service';
import { TransportFuelService } from './transport-fuel.service';
import { TransportFleetService } from './transport-fleet.service';
import { TransportRoutesService } from './transport-routes.service';
import { TransportAssignmentsService } from './transport-assignments.service';
import { TransportIncidentsService } from './transport-incidents.service';
import { PrismaModule } from '../prisma/prisma.module';
import { TransportCreationController } from './transport-creation.controller';
import { TransportVehicleRecordsController } from './transport-vehicle-records.controller';
import { TransportHandoverAuthoritiesController } from './transport-handover-authorities.controller';
import { TransportHandoverAuthoritiesService } from './transport-handover-authorities.service';
import { TransportHandoverLearnersService } from './transport-handover-learners.service';
import { familyControllersInBuild } from '../common/department-family-release.helper';

/**
 * Feature 13 FR-003 (LB-06-F15): the transport family (BP-DEPT-TRANSPORT-001) is
 * absent from FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime
 * registers none of these controllers (router 404, no OpenAPI path).
 */
export const TRANSPORT_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-TRANSPORT-001',
  [
    TransportCreationController,
    TransportController,
    TransportVehicleRecordsController,
    TransportDriversController,
    TransportRoutesController,
    TransportRouteStopsController,
    TransportAssignmentsController,
    TransportStudentAssignmentsController,
    TransportOfficerStatsController,
    TransportTripsController,
    TransportFuelController,
    TransportHandoverAuthoritiesController,
  ],
);

@Module({
  imports: [PrismaModule],
  controllers: [...TRANSPORT_CONTROLLERS],
  providers: [
    TransportService,
    TransportOfficerStatsService,
    TransportTripsService,
    TransportFuelService,
    TransportFleetService,
    TransportRoutesService,
    TransportAssignmentsService,
    TransportIncidentsService,
    TransportHandoverAuthoritiesService,
    TransportHandoverLearnersService,
  ],
  exports: [TransportService],
})
export class TransportModule {}
