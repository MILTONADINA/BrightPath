import 'reflect-metadata';
import { TransportController } from './transport.controller';
import { TransportDriversController } from './transport-drivers.controller';
import { TransportRoutesController } from './transport-routes.controller';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportAssignmentsController } from './transport-assignments.controller';
import { TransportFuelController } from './transport-fuel.controller';
import { TransportOfficerStatsController } from './transport-officer-stats.controller';
import { TransportTripsController } from './transport-trips.controller';
import { ListLimitQueryDto } from './dto/transport-trips.dto';

const API_RESPONSE = 'swagger/apiResponse';
const API_OPERATION = 'swagger/apiOperation';

function handler(proto: object, name: string): object {
  return (proto as Record<string, object>)[name];
}

describe('transport contract: 401, operation summaries, reorder schema', () => {
  it.each([
    TransportController,
    TransportDriversController,
    TransportRoutesController,
    TransportRouteStopsController,
    TransportAssignmentsController,
    TransportFuelController,
    TransportOfficerStatsController,
    TransportTripsController,
  ])('%p documents a 401 on every handler', (controller) => {
    const meta = Reflect.getMetadata(API_RESPONSE, controller) as Record<
      string,
      unknown
    >;
    expect(Object.keys(meta)).toContain('401');
  });

  it.each([
    [TransportRoutesController.prototype, 'findAllRoutes'],
    [TransportRoutesController.prototype, 'deleteRoute'],
  ])('%p.%s has an ApiOperation summary', (proto, name) => {
    const op = Reflect.getMetadata(API_OPERATION, handler(proto, name)) as
      { summary?: string } | undefined;
    expect(op?.summary).toEqual(expect.any(String));
  });

  it('documents a typed 200, 403 and 404 on officer-stats', () => {
    const meta = Reflect.getMetadata(
      API_RESPONSE,
      handler(TransportOfficerStatsController.prototype, 'officerStats'),
    ) as Record<string, { type?: unknown }>;
    expect(meta['200'].type).toBeDefined();
    expect(Object.keys(meta)).toEqual(expect.arrayContaining(['403', '404']));
  });

  it('keeps the fuel list handler default equal to the documented default', () => {
    const list = jest.fn();
    const controller = new TransportFuelController({ list } as never);
    controller.list({ user: { sub: 'u' } } as never, {});
    const documented = (
      Reflect.getMetadata(
        'swagger/apiModelPropertiesArray',
        ListLimitQueryDto.prototype,
      ) as string[]
    ).includes(':limit');
    expect(documented).toBe(true);
    const meta = Reflect.getMetadata(
      'swagger/apiModelProperties',
      ListLimitQueryDto.prototype,
      'limit',
    ) as { default?: number };
    expect(list).toHaveBeenCalledWith('u', meta.default);
  });

  it('documents a schema on the stop-reorder 200', () => {
    const meta = Reflect.getMetadata(
      API_RESPONSE,
      handler(TransportRouteStopsController.prototype, 'reorderStops'),
    ) as Record<string, { type?: unknown }>;
    expect(meta['200'].type).toBeDefined();
  });
});
