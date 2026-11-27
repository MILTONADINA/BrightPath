import { Injectable } from '@nestjs/common';
import { TransportFleetService } from './transport-fleet.service';
import { TransportRoutesService } from './transport-routes.service';
import { TransportAssignmentsService } from './transport-assignments.service';
import { TransportFacadeHelper } from './transport-facade-helper';

@Injectable()
export class TransportService extends TransportFacadeHelper {
  constructor(
    fleet: TransportFleetService,
    routes: TransportRoutesService,
    assignments: TransportAssignmentsService,
  ) {
    super(fleet, routes, assignments);
  }
}
