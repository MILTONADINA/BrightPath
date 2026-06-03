import { Module } from '@nestjs/common';
import { TransportController } from './transport.controller';
import { TransportDriversController } from './transport-drivers.controller';
import { TransportRoutesController } from './transport-routes.controller';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportAssignmentsController } from './transport-assignments.controller';
import { TransportStudentAssignmentsController } from './transport-student-assignments.controller';
import { TransportService } from './transport.service';
import { TransportFleetService } from './transport-fleet.service';
import { TransportRoutesService } from './transport-routes.service';
import { TransportAssignmentsService } from './transport-assignments.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    TransportController,
    TransportDriversController,
    TransportRoutesController,
    TransportRouteStopsController,
    TransportAssignmentsController,
    TransportStudentAssignmentsController,
  ],
  providers: [
    TransportService,
    TransportFleetService,
    TransportRoutesService,
    TransportAssignmentsService,
  ],
  exports: [TransportService],
})
export class TransportModule {}
