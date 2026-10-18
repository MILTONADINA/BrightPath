import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateTripDto,
  UpdateTripDto,
  CreateFuelLogDto,
  ListLimitQueryDto,
} from './transport-trips.dto';

const UUID = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';

describe('CreateTripDto', () => {
  it('passes with valid data', async () => {
    const dto = plainToInstance(CreateTripDto, {
      vehicle_id: UUID,
      trip_date: '2026-07-14',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a non-uuid vehicle_id', async () => {
    const dto = plainToInstance(CreateTripDto, {
      vehicle_id: 'nope',
      trip_date: '2026-07-14',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'vehicle_id')).toBe(true);
  });

  it('rejects a non-date trip_date', async () => {
    const dto = plainToInstance(CreateTripDto, {
      vehicle_id: UUID,
      trip_date: 'yesterday',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'trip_date')).toBe(true);
  });

  it('rejects an invalid status', async () => {
    const dto = plainToInstance(CreateTripDto, {
      vehicle_id: UUID,
      trip_date: '2026-07-14',
      status: 'flying',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'status')).toBe(true);
  });

  it('accepts an empty-string route_id/driver_id (portal "no selection") → undefined', async () => {
    // The Schedule Trip dialog sends route_id:"" when no route is picked; the
    // transform maps "" -> undefined so @IsUUID does not 400 the request.
    const dto = plainToInstance(CreateTripDto, {
      vehicle_id: UUID,
      trip_date: '2026-07-14',
      route_id: '',
      driver_id: '',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.route_id).toBeUndefined();
    expect(dto.driver_id).toBeUndefined();
  });
});

describe('UpdateTripDto', () => {
  it('passes when empty', async () => {
    const dto = plainToInstance(UpdateTripDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a negative passengers count', async () => {
    const dto = plainToInstance(UpdateTripDto, { passengers: -3 });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'passengers')).toBe(true);
  });
});

describe('CreateFuelLogDto', () => {
  it('passes with valid data', async () => {
    const dto = plainToInstance(CreateFuelLogDto, {
      vehicle_id: UUID,
      date: '2026-07-14',
      liters: 45.5,
      cost: '6800.00',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects negative liters', async () => {
    const dto = plainToInstance(CreateFuelLogDto, {
      vehicle_id: UUID,
      date: '2026-07-14',
      liters: -1,
      cost: '10.00',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'liters')).toBe(true);
  });

  it('rejects liters/cost over the Decimal column bound (no DB overflow → 500)', async () => {
    const litersDto = plainToInstance(CreateFuelLogDto, {
      vehicle_id: UUID,
      date: '2026-07-14',
      liters: 100_000_000, // > Decimal(10,2)
      cost: '10.00',
    });
    expect(
      (await validate(litersDto)).some((e) => e.property === 'liters'),
    ).toBe(true);
    const costDto = plainToInstance(CreateFuelLogDto, {
      vehicle_id: UUID,
      date: '2026-07-14',
      liters: 10,
      cost: '10000000000.00', // > Decimal(12,2)
    });
    expect((await validate(costDto)).some((e) => e.property === 'cost')).toBe(
      true,
    );
  });

  it('rejects a non-numeric cost', async () => {
    const dto = plainToInstance(CreateFuelLogDto, {
      vehicle_id: UUID,
      date: '2026-07-14',
      liters: 1,
      cost: 'lots',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'cost')).toBe(true);
  });
});

describe('ListLimitQueryDto', () => {
  it('coerces a string limit to a number', async () => {
    const dto = plainToInstance(ListLimitQueryDto, { limit: '15' });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(15);
  });

  it('rejects a limit below 1', async () => {
    const dto = plainToInstance(ListLimitQueryDto, { limit: '0' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });

  it('rejects a limit above the documented maximum of 200', async () => {
    const dto = plainToInstance(ListLimitQueryDto, { limit: '999999' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });
});
