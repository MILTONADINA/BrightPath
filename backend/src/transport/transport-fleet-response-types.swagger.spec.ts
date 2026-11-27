import { TransportAssignmentsController } from './transport-assignments.controller';
import { TransportDriversController } from './transport-drivers.controller';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportController } from './transport.controller';
import { TransportDriverRowDto } from './dto/transport-driver-response.dto';
import {
  TransportDriverDetailDto,
  TransportDriverPageResponseDto,
  TransportDriverVehicleAssignmentRowDto,
  TransportVehicleListItemDto,
} from './dto/transport-fleet-response.dto';
import { TransportRouteStopRowDto } from './dto/transport-read-response.dto';

const API_RESPONSE = 'swagger/apiResponse';

type Controller = { prototype: object };
type Entry = { type?: unknown; isArray?: boolean };

const response = (controller: Controller, handler: string, status: number) =>
  (
    Reflect.getMetadata(
      API_RESPONSE,
      (controller.prototype as Record<string, object>)[handler],
    ) as Record<string, Entry> | undefined
  )?.[String(status)];

describe('transport fleet and route-stop successes publish a concrete schema', () => {
  it.each([
    [
      TransportDriversController,
      'findAllDrivers',
      200,
      TransportDriverPageResponseDto,
      false,
    ],
    [
      TransportDriversController,
      'findDriver',
      200,
      TransportDriverDetailDto,
      false,
    ],
    [
      TransportDriversController,
      'updateDriver',
      200,
      TransportDriverRowDto,
      false,
    ],
    [
      TransportController,
      'findAllVehicles',
      200,
      TransportVehicleListItemDto,
      true,
    ],
    [
      TransportController,
      'findVehicle',
      200,
      TransportVehicleListItemDto,
      false,
    ],
    [
      TransportRouteStopsController,
      'addRouteStop',
      201,
      TransportRouteStopRowDto,
      false,
    ],
    [
      TransportRouteStopsController,
      'updateRouteStop',
      200,
      TransportRouteStopRowDto,
      false,
    ],
    [
      TransportAssignmentsController,
      'assignDriverToVehicle',
      201,
      TransportDriverVehicleAssignmentRowDto,
      false,
    ],
    [
      TransportAssignmentsController,
      'endDriverAssignment',
      200,
      TransportDriverVehicleAssignmentRowDto,
      false,
    ],
  ] as const)('%p.%s %s', (controller, handler, status, type, isArray) => {
    const entry = response(controller, handler, status);
    expect(entry?.type).toBe(type);
    expect(entry?.isArray === true).toBe(isArray);
  });
});
