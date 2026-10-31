import { TransportDriversController } from './transport-drivers.controller';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportRoutesController } from './transport-routes.controller';
import { TransportStudentAssignmentsController } from './transport-student-assignments.controller';
import { TransportController } from './transport.controller';
import {
  TransportAssignmentRowDto,
  TransportDeleteResultDto,
} from './dto/transport-delete-response.dto';

const API_RESPONSE = 'swagger/apiResponse';

const okTypeOf = (controller: { prototype: object }, method: string) => {
  const handler = (controller.prototype as Record<string, unknown>)[method];
  const responses: Record<string, { type?: unknown }> | undefined =
    Reflect.getMetadata(API_RESPONSE, handler as object);
  return responses?.['200']?.type;
};

describe('transport DELETE 200 responses carry a schema', () => {
  it.each([
    ['deleteVehicle', TransportController, TransportDeleteResultDto],
    ['deleteDriver', TransportDriversController, TransportDeleteResultDto],
    ['deleteRoute', TransportRoutesController, TransportDeleteResultDto],
    [
      'deleteRouteStop',
      TransportRouteStopsController,
      TransportDeleteResultDto,
    ],
    [
      'removeStudentAssignment',
      TransportStudentAssignmentsController,
      TransportAssignmentRowDto,
    ],
  ])('%s', (method, controller, dto) => {
    expect(okTypeOf(controller, method)).toBe(dto);
  });
});
