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

@Module({
  imports: [PrismaModule],
  controllers: [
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
  ],
  providers: [
    TransportService,
    TransportOfficerStatsService,
    TransportTripsService,
    TransportFuelService,
    TransportFleetService,
    TransportRoutesService,
    TransportAssignmentsService,
    TransportIncidentsService,
  ],
  exports: [TransportService],
})
export class TransportModule {}
