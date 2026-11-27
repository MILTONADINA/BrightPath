import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListTransportDriversQueryDto } from './list-transport-drivers-query.dto';
import { ListTransportVehiclesQueryDto } from './list-transport-vehicles-query.dto';

type Query = new () => object;

async function errorsFor(cls: Query, raw: Record<string, unknown>) {
  const errors = await validate(plainToInstance(cls, raw));
  return errors.map((e) => e.property);
}

describe.each([
  ['drivers', ListTransportDriversQueryDto],
  ['vehicles', ListTransportVehiclesQueryDto],
])('%s list query bounds', (_name, cls) => {
  it('accepts an empty query and exactly page 100000 / limit 100', async () => {
    expect(await errorsFor(cls, {})).toEqual([]);
    expect(await errorsFor(cls, { page: '100000', limit: '100' })).toEqual([]);
  });

  it('rejects a page above 100000 (an unbounded SQL OFFSET)', async () => {
    expect(await errorsFor(cls, { page: '100001' })).toEqual(['page']);
  });

  it('rejects page 0, a non-numeric page and limits outside 1..100', async () => {
    expect(await errorsFor(cls, { page: '0' })).toEqual(['page']);
    expect(await errorsFor(cls, { page: 'abc' })).toEqual(['page']);
    expect(await errorsFor(cls, { limit: '101' })).toEqual(['limit']);
    expect(await errorsFor(cls, { limit: '0' })).toEqual(['limit']);
  });
});

describe('ListTransportVehiclesQueryDto filters', () => {
  it('parses serviceDue as a boolean and rejects any other value', async () => {
    const parsed = plainToInstance(ListTransportVehiclesQueryDto, {
      serviceDue: 'true',
    });
    expect(parsed.serviceDue).toBe(true);
    expect(
      await errorsFor(ListTransportVehiclesQueryDto, { serviceDue: 'yes' }),
    ).toEqual(['serviceDue']);
  });
});

describe.each([
  ['drivers', ListTransportDriversQueryDto],
  ['vehicles', ListTransportVehiclesQueryDto],
])('%s list query OpenAPI metadata', (_name, cls) => {
  it.each(['page', 'limit'])(
    'declares %s as an integer schema (it is @IsInt)',
    (key) => {
      const meta: unknown = Reflect.getMetadata(
        'swagger/apiModelProperties',
        cls.prototype,
        key,
      );
      expect(meta).toEqual(expect.objectContaining({ type: 'integer' }));
    },
  );
});
