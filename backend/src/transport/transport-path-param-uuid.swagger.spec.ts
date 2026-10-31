import { TransportRoutesController } from './transport-routes.controller';
import { TransportRouteStopsController } from './transport-route-stops.controller';
import { TransportTripsController } from './transport-trips.controller';

type Param = { name: string; in: string; format?: string };
type Controller = { prototype: object };

const paramsOf = (controller: Controller, method: string): Param[] =>
  Reflect.getMetadata(
    'swagger/apiParameters',
    (controller.prototype as Record<string, object>)[method],
  ) ?? [];

describe('every ParseUUIDPipe path param is documented as a uuid', () => {
  it.each([
    [TransportRoutesController, 'findRoute', 'id'],
    [TransportRoutesController, 'updateRoute', 'id'],
    [TransportRoutesController, 'deleteRoute', 'id'],
    [TransportRouteStopsController, 'publishRoute', 'routeId'],
    [TransportRouteStopsController, 'listRouteVersions', 'routeId'],
  ])('%p.%s documents %s with format uuid', (controller, method, name) => {
    const matching = paramsOf(controller, method).filter(
      (p) => p.name === name,
    );
    expect(matching).toHaveLength(1);
    expect(matching[0].format).toBe('uuid');
  });
});

describe('the trips controller documents the 401 an absent actor gets', () => {
  it('names the missing actor, not a 403', () => {
    const responses = Reflect.getMetadata(
      'swagger/apiResponse',
      TransportTripsController,
    ) as Record<string, { description?: string }>;
    expect(responses['401']?.description).toContain(
      'Authenticated actor required',
    );
    expect(responses['403']?.description).not.toContain(
      'Authenticated user required',
    );
  });
});
