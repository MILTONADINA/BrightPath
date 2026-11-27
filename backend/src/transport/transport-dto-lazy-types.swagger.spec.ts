import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import * as fleetDtos from './dto/transport-fleet-response.dto';
import * as readDtos from './dto/transport-read-response.dto';
import * as transportDtos from './dto/transport.dto';
import { ListTripsQueryDto } from './dto/transport-trips.dto';
import { TransportRouteListQueryDto } from './dto/transport-route-list-query.dto';

const MODEL_PROPERTIES = 'swagger/apiModelProperties';
const MODEL_PROPERTY_NAMES = 'swagger/apiModelPropertiesArray';

type Lazy = { type?: unknown };

const documentedClasses = (module: Record<string, unknown>) =>
  Object.entries(module).flatMap(([name, value]) =>
    typeof value === 'function' &&
    typeof value.prototype === 'object' &&
    value.prototype !== null &&
    Reflect.hasMetadata(MODEL_PROPERTY_NAMES, value.prototype)
      ? [{ name, prototype: value.prototype as object }]
      : [],
  );

describe('transport DTO lazy swagger types', () => {
  it.each([
    ['fleet response', fleetDtos],
    ['read response', readDtos],
    ['transport', transportDtos],
  ])(
    '%s: every lazy type thunk resolves to a defined class (no circular-import hole)',
    (_label, module) => {
      let thunks = 0;
      for (const { name, prototype } of documentedClasses(module)) {
        const props = Reflect.getMetadata(
          MODEL_PROPERTY_NAMES,
          prototype,
        ) as string[];
        for (const prop of props.map((p) => p.replace(/^:/, ''))) {
          const meta = Reflect.getMetadata(
            MODEL_PROPERTIES,
            prototype,
            prop,
          ) as Lazy | undefined;
          const type = meta?.type;
          if (typeof type === 'function' && !Object.hasOwn(type, 'prototype')) {
            const resolved: unknown = (type as () => unknown)();
            const target = Array.isArray(resolved) ? resolved[0] : resolved;
            thunks += 1;
            expect({ name, prop, defined: typeof target }).toEqual({
              name,
              prop,
              defined: 'function',
            });
          }
        }
      }
      expect(thunks).toBeGreaterThan(0);
    },
  );
});

describe('transport query DTO transforms', () => {
  it.each([
    ['true', true],
    ['false', false],
    ['maybe', 'maybe'],
  ])('route list active=%s is transformed to %p', (raw, expected) => {
    const dto = plainToInstance(TransportRouteListQueryDto, { active: raw });
    expect(dto.active).toBe(expected);
  });

  it('trip history page is coerced from the query string', () => {
    const dto = plainToInstance(ListTripsQueryDto, { page: '2' });
    expect(dto.page).toBe(2);
  });
});
