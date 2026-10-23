import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import * as tripDtos from './transport-trips.dto';
import {
  CreateTripDto,
  UpdateTripDto,
  CreateFuelLogDto,
  ListLimitQueryDto,
  TodayTripsQueryDto,
  EscalateIncidentDto,
  IncidentListQueryDto,
  PublishRouteDto,
  RecordAlightingDto,
  RecordBoardingDto,
  RecordIncidentDto,
  ResolveHandoverDto,
  RouteVersionListQueryDto,
} from './transport-trips.dto';

const UUID = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';

describe('CreateTripDto', () => {
  it('passes with valid data', async () => {
    const dto = plainToInstance(CreateTripDto, {
      intent_id: UUID,
      vehicle_id: UUID,
      trip_date: '2026-07-14',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('requires a uuid intent_id', async () => {
    for (const intent of [undefined, 'nope', '']) {
      const dto = plainToInstance(CreateTripDto, {
        intent_id: intent,
        vehicle_id: UUID,
        trip_date: '2026-07-14',
      });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'intent_id')).toBe(true);
    }
  });

  it('rejects a null route_id on update (a route cannot be cleared)', async () => {
    const dto = plainToInstance(UpdateTripDto, { route_id: null });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'route_id')).toBe(true);
  });

  it('rejects a non-uuid vehicle_id', async () => {
    const dto = plainToInstance(CreateTripDto, {
      intent_id: UUID,
      vehicle_id: 'nope',
      trip_date: '2026-07-14',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'vehicle_id')).toBe(true);
  });

  it('rejects a non-date trip_date', async () => {
    const dto = plainToInstance(CreateTripDto, {
      intent_id: UUID,
      vehicle_id: UUID,
      trip_date: 'yesterday',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'trip_date')).toBe(true);
  });

  it('rejects an invalid status', async () => {
    const dto = plainToInstance(CreateTripDto, {
      intent_id: UUID,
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
      intent_id: UUID,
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

  it.each(['route_id', 'driver_id'])(
    'rejects an empty-string %s instead of reading it as "no change"',
    async (field) => {
      const dto = plainToInstance(UpdateTripDto, { [field]: '' });
      expect(dto[field as 'route_id' | 'driver_id']).toBe('');
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === field)).toBe(true);
    },
  );

  it('rejects a negative passengers count', async () => {
    const dto = plainToInstance(UpdateTripDto, { passengers: -3 });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'passengers')).toBe(true);
  });
});

describe('ListFuelLogsQueryDto', () => {
  it('pages like trips: limit up to 100 and page from 1', async () => {
    const ok = plainToInstance(tripDtos.ListFuelLogsQueryDto, {
      limit: '100',
      page: '3',
    });
    expect(await validate(ok)).toHaveLength(0);
    expect([ok.limit, ok.page]).toEqual([100, 3]);
    for (const bad of [{ limit: '101' }, { page: '0' }, { page: '1001' }]) {
      const errors = await validate(
        plainToInstance(tripDtos.ListFuelLogsQueryDto, bad),
      );
      expect(errors).not.toHaveLength(0);
    }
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

  it('accepts 100 and rejects a limit above the documented maximum of 100', async () => {
    const maximum = plainToInstance(ListLimitQueryDto, { limit: '100' });
    expect(await validate(maximum)).toHaveLength(0);

    const aboveMaximum = plainToInstance(ListLimitQueryDto, { limit: '101' });
    const errors = await validate(aboveMaximum);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });
});

describe('BPA-TRANSPORT custody and incident DTOs', () => {
  const valid = async (cls: any, plain: Record<string, unknown>) =>
    (await validate(plainToInstance(cls, plain))).map((e) => e.property);
  const base = {
    event_id: UUID,
    student_id: UUID,
    captured_at: '2026-10-12T06:40:00.000Z',
  };

  it('accepts a minimal boarding capture and rejects bad ids, dates and long labels', async () => {
    expect(await valid(RecordBoardingDto, base)).toEqual([]);
    expect(
      await valid(RecordBoardingDto, {
        ...base,
        location_present: true,
        stop_label: 'Main gate',
      }),
    ).toEqual([]);
    const errors = await valid(RecordBoardingDto, {
      event_id: 'x',
      student_id: 'y',
      captured_at: 'yesterday',
      stop_label: 'g'.repeat(101),
      location_present: 'yes',
    });
    expect(errors.sort()).toEqual([
      'captured_at',
      'event_id',
      'location_present',
      'stop_label',
      'student_id',
    ]);
  });

  it('requires an outcome for alighting and treats a phone number as bounded, ignorable text', async () => {
    expect(
      await valid(RecordAlightingDto, {
        ...base,
        outcome: 'confirmed',
        recipient_ref: 'g1',
        verification_ref: 'v1',
      }),
    ).toEqual([]);
    expect(
      await valid(RecordAlightingDto, {
        ...base,
        outcome: 'uncertain',
        recipient_phone: '+254700000001',
      }),
    ).toEqual([]);
    expect(await valid(RecordAlightingDto, base)).toContain('outcome');
    expect(
      await valid(RecordAlightingDto, { ...base, outcome: 'released' }),
    ).toContain('outcome');
    expect(
      await valid(RecordAlightingDto, {
        ...base,
        outcome: 'confirmed',
        recipient_phone: '1'.repeat(21),
      }),
    ).toContain('recipient_phone');
  });

  it('requires a reason and verification reference to resolve a handover', async () => {
    expect(
      await valid(ResolveHandoverDto, {
        resolution_id: UUID,
        reason: 'ID checked',
        verification_ref: 'v1',
      }),
    ).toEqual([]);
    expect(
      (
        await valid(ResolveHandoverDto, {
          resolution_id: UUID,
          reason: '',
          verification_ref: '',
        })
      ).sort(),
    ).toEqual(['reason', 'verification_ref']);
    expect(
      await valid(ResolveHandoverDto, {
        resolution_id: UUID,
        reason: 'r'.repeat(1001),
        verification_ref: 'v',
        recipient_ref: 'x'.repeat(101),
      }),
    ).toEqual(expect.arrayContaining(['reason', 'recipient_ref']));
  });

  it('keeps incident kinds and authority classes to lower-case tokens', async () => {
    const incident = {
      id: UUID,
      trip_id: UUID,
      kind: 'breakdown',
      captured_at: '2026-10-12T07:05:00.000Z',
    };
    expect(await valid(RecordIncidentDto, incident)).toEqual([]);
    expect(
      await valid(RecordIncidentDto, {
        ...incident,
        kind: 'Bad Kind',
        summary: 's'.repeat(2001),
        student_id: 'nope',
      }),
    ).toEqual(expect.arrayContaining(['kind', 'summary', 'student_id']));
    expect(
      await valid(EscalateIncidentDto, {
        intent_id: UUID,
        authority_class: 'emergency_services',
        reason: 'r',
      }),
    ).toEqual([]);
    expect(
      await valid(EscalateIncidentDto, {
        intent_id: UUID,
        authority_class: 'Police!',
        reason: '',
      }),
    ).toEqual(expect.arrayContaining(['authority_class', 'reason']));
  });

  it('rejects whitespace-only text the database CHECKs would refuse', async () => {
    expect(
      await valid(EscalateIncidentDto, {
        intent_id: UUID,
        authority_class: 'emergency_services',
        reason: '   ',
      }),
    ).toEqual(['reason']);
    expect(
      await valid(ResolveHandoverDto, {
        resolution_id: UUID,
        reason: ' \t ',
        verification_ref: '  ',
      }),
    ).toEqual(['reason', 'verification_ref']);
    expect(
      await valid(RecordAlightingDto, {
        event_id: UUID,
        student_id: UUID,
        captured_at: '2026-07-14T07:00:00.000Z',
        outcome: 'confirmed',
        recipient_ref: ' ',
        verification_ref: ' ',
      }),
    ).toEqual(['recipient_ref', 'verification_ref']);
  });

  it('bounds the list queries and requires a publish intent', async () => {
    expect(
      await valid(IncidentListQueryDto, { limit: '25', after: 'abc' }),
    ).toEqual([]);
    expect(await valid(IncidentListQueryDto, { limit: '101' })).toContain(
      'limit',
    );
    expect(
      await valid(RouteVersionListQueryDto, {
        limit: '5',
        before_version: '3',
      }),
    ).toEqual([]);
    expect(
      await valid(RouteVersionListQueryDto, { before_version: '0' }),
    ).toContain('before_version');
    expect(
      await valid(RouteVersionListQueryDto, { before_version: '2147483647' }),
    ).toEqual([]);
    expect(
      await valid(RouteVersionListQueryDto, { before_version: '2147483648' }),
    ).toContain('before_version');
    expect(await valid(PublishRouteDto, {})).toContain('intent_id');
    expect(await valid(PublishRouteDto, { intent_id: UUID })).toEqual([]);
  });

  it('resolves every Swagger type thunk of the published request and response schemas', () => {
    let thunks = 0;
    for (const exported of Object.values(tripDtos)) {
      if (typeof exported !== 'function' || !exported.prototype) continue;
      const names: string[] =
        Reflect.getMetadata(
          'swagger/apiModelPropertiesArray',
          exported.prototype,
        ) ?? [];
      for (const name of names) {
        const meta = Reflect.getMetadata(
          'swagger/apiModelProperties',
          exported.prototype,
          name.slice(1),
        );
        if (typeof meta?.type === 'function' && !meta.type.prototype) {
          const resolved = meta.type();
          expect([].concat(resolved)[0]).toBeDefined();
          thunks += 1;
        }
      }
    }
    expect(thunks).toBeGreaterThan(10);
    // The decorator factories hand back real decorators for the route endpoints.
    expect(typeof tripDtos.RoutePublishResponse()).toBe('function');
    expect(typeof tripDtos.RouteVersionsResponse()).toBe('function');
  });
});

describe('TodayTripsQueryDto', () => {
  it('accepts limit 100 / page 2 and rejects limit 101 or page 0', async () => {
    const ok = plainToInstance(TodayTripsQueryDto, { limit: '100', page: '2' });
    expect(await validate(ok)).toHaveLength(0);
    for (const bad of [{ limit: '101' }, { page: '0' }]) {
      const errors = await validate(plainToInstance(TodayTripsQueryDto, bad));
      expect(errors).toHaveLength(1);
    }
  });
});
