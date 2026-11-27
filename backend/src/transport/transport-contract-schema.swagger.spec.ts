import { Prisma } from '@prisma/client';
import * as readDtos from './dto/transport-read-response.dto';
import * as tripDtos from './dto/transport-trips.dto';
import { AssignStudentResponseDto } from './dto/transport-trips.dto';

const MODEL_PROPERTIES = 'swagger/apiModelProperties';
const MODEL_PROPERTY_NAMES = 'swagger/apiModelPropertiesArray';

type Property = {
  type?: unknown;
  enum?: unknown;
  nullable?: boolean;
};

const classes = (module: Record<string, unknown>) =>
  Object.entries(module).filter(
    (entry): entry is [string, { prototype: object }] =>
      typeof entry[1] === 'function' &&
      typeof (entry[1] as { prototype?: unknown }).prototype === 'object' &&
      Reflect.hasMetadata(
        MODEL_PROPERTY_NAMES,
        (entry[1] as { prototype: object }).prototype,
      ),
  );

describe('transport response schemas', () => {
  it('AssignStudentResponseDto documents every field of the route assignment row', () => {
    const documented = (
      Reflect.getMetadata(
        MODEL_PROPERTY_NAMES,
        AssignStudentResponseDto.prototype,
      ) as string[]
    ).map((name) => name.replace(/^:/, ''));
    expect(
      Object.values(Prisma.Transport_assignmentsScalarFieldEnum).length,
    ).toBeGreaterThan(0);
    for (const field of Object.values(
      Prisma.Transport_assignmentsScalarFieldEnum,
    )) {
      expect(documented).toContain(field);
    }
  });

  it.each([
    ['trips', tripDtos],
    ['read', readDtos],
  ])(
    '%s DTOs give every nullable property an explicit type (a union reflects as object)',
    (_name, module) => {
      const untyped: string[] = [];
      for (const [className, cls] of classes(module)) {
        const names = (
          Reflect.getMetadata(MODEL_PROPERTY_NAMES, cls.prototype) as string[]
        ).map((name) => name.replace(/^:/, ''));
        for (const name of names) {
          const meta = Reflect.getMetadata(
            MODEL_PROPERTIES,
            cls.prototype,
            name,
          ) as Property | undefined;
          if (
            meta?.nullable === true &&
            meta.type === undefined &&
            meta.enum === undefined
          ) {
            untyped.push(`${className}.${name}`);
          }
        }
      }
      expect(untyped).toEqual([]);
    },
  );

  it('TransportTripDto.passengers is an integer, not an object', () => {
    const meta = Reflect.getMetadata(
      MODEL_PROPERTIES,
      tripDtos.TransportTripDto.prototype,
      'passengers',
    ) as Property;
    expect(meta.type).toBe('integer');
  });
});
