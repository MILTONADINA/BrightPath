import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  AssignStudentDto,
  CreateVehicleDto,
  CreateDriverDto,
  CreateRouteDto,
  CreateRouteStopDto,
  ReorderStopsDto,
  StopOrderItemDto,
  UpdateVehicleDto,
  VehicleEvidenceDto,
} from './transport.dto';

describe('CreateVehicleDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateVehicleDto, {
      vehicle_registration: 'KAA 123B',
      vehicle_type: 'bus',
      capacity: 30,
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      intent_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567891',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('requires a client intent on every vehicle write', async () => {
    const body = {
      vehicle_registration: 'KAA 123B',
      vehicle_type: 'bus',
      capacity: 30,
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    };
    expect(
      (await validate(plainToInstance(CreateVehicleDto, body))).map(
        (e) => e.property,
      ),
    ).toEqual(['intent_id']);
    expect(
      (await validate(plainToInstance(UpdateVehicleDto, { capacity: 20 }))).map(
        (e) => e.property,
      ),
    ).toEqual(['intent_id']);
  });

  // vehicle_type is VarChar(50); make is VarChar(100). Reject over-width.
  it('rejects vehicle_type over VarChar(50)', async () => {
    const dto = plainToInstance(CreateVehicleDto, {
      vehicle_registration: 'KAA 123B',
      vehicle_type: 'b'.repeat(51),
      capacity: 30,
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'vehicle_type')).toBe(true);
  });

  it('rejects make over VarChar(100)', async () => {
    const dto = plainToInstance(CreateVehicleDto, {
      vehicle_registration: 'KAA 123B',
      vehicle_type: 'bus',
      capacity: 30,
      make: 'M'.repeat(101),
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'make')).toBe(true);
  });

  // R62: capacity is an int4 column — an absurd value must 400, not overflow
  // Postgres (integer_out_of_range) into an unhandled 500.
  it('rejects a capacity above the @Max (int4-overflow guard)', async () => {
    const dto = plainToInstance(CreateVehicleDto, {
      vehicle_registration: 'KAA 123B',
      vehicle_type: 'bus',
      capacity: 9999999999,
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'capacity')).toBe(true);
  });

  // capacity must seat at least one rider; year is bounded to a plausible range.
  it('rejects a capacity below 1 (@Min)', async () => {
    const dto = plainToInstance(CreateVehicleDto, {
      vehicle_registration: 'KAA 123B',
      vehicle_type: 'bus',
      capacity: 0,
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'capacity')).toBe(true);
  });

  it('rejects a year below 1900 (@Min)', async () => {
    const dto = plainToInstance(CreateVehicleDto, {
      vehicle_registration: 'KAA 123B',
      vehicle_type: 'bus',
      capacity: 30,
      year: 1899,
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'year')).toBe(true);
  });

  it('rejects a year above 2100 (@Max)', async () => {
    const dto = plainToInstance(CreateVehicleDto, {
      vehicle_registration: 'KAA 123B',
      vehicle_type: 'bus',
      capacity: 30,
      year: 2101,
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'year')).toBe(true);
  });
});

describe('CreateDriverDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateDriverDto, {
      first_name: 'John',
      last_name: 'Doe',
      phone: '+254712345678',
      license_number: 'DL-12345',
      license_expiry: '2027-12-31',
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  // VarChar bounds mirror the schema: phone VarChar(20); national_id/
  // license_number VarChar(100). An over-width string would be truncated or
  // rejected at the DB layer — the DTO must reject it first.
  it('rejects phone over VarChar(20)', async () => {
    const dto = plainToInstance(CreateDriverDto, {
      first_name: 'John',
      last_name: 'Doe',
      phone: '+'.padEnd(21, '2'),
      license_number: 'DL-12345',
      license_expiry: '2027-12-31',
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'phone')).toBe(true);
  });

  it('rejects national_id over VarChar(100)', async () => {
    const dto = plainToInstance(CreateDriverDto, {
      first_name: 'John',
      last_name: 'Doe',
      phone: '+254712345678',
      license_number: 'DL-12345',
      license_expiry: '2027-12-31',
      national_id: 'X'.repeat(101),
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'national_id')).toBe(true);
  });
});

describe('CreateRouteDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateRouteDto, {
      route_name: 'Westlands Route',
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  // organization_id is server-derived from the caller's tenant — the portal
  // never sends it, so an omitted value must validate cleanly.
  it('passes when organization_id is omitted (server-injected)', async () => {
    const dto = plainToInstance(CreateRouteDto, {
      route_name: 'Westlands Route',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  // route_code is VarChar(50); driver_phone is VarChar(20). Reject over-width.
  it('rejects route_code over VarChar(50)', async () => {
    const dto = plainToInstance(CreateRouteDto, {
      route_name: 'Westlands Route',
      route_code: 'R'.repeat(51),
      organization_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'route_code')).toBe(true);
  });

  it('should validate nested', async () => {
    // @ValidateNested on ReorderStopsDto.stops reaches each StopOrderItemDto.
    const dto = plainToInstance(ReorderStopsDto, {
      stops: [{ stopId: 'not-a-uuid', order: 0 }],
    });
    const errors = await validate(dto);
    const stops = errors.find((e) => e.property === 'stops');
    const item = stops?.children?.[0]?.children ?? [];
    expect(item.map((e) => e.property).sort()).toEqual(['order', 'stopId']);
  });
});

describe('ReorderStopsDto', () => {
  it('runs the @Type(() => StopOrderItemDto) factory when transforming', async () => {
    const dto = plainToInstance(ReorderStopsDto, {
      stops: [{ stop_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', order: 1 }],
    });
    expect(dto.stops[0]).toBeInstanceOf(StopOrderItemDto);
  });

  it('plain instantiation does not throw', () => {
    expect(() => new ReorderStopsDto()).not.toThrow();
    expect(() => new StopOrderItemDto()).not.toThrow();
  });

  // R14-05: each element becomes a separate updateMany inside one $transaction;
  // the array is bounded 1..100 so one request cannot hold thousands of locked
  // write statements.
  const makeStops = (n: number) =>
    Array.from({ length: n }, (_unused, i) => ({
      stopId: `a1b2c3d4-e5f6-7890-abcd-${String(i).padStart(12, '0')}`,
      order: i + 1,
    }));

  it('rejects an empty stops array (ArrayMinSize)', async () => {
    const dto = plainToInstance(ReorderStopsDto, { stops: [] });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'stops')).toBe(true);
  });

  it('rejects a stops array above the 100 cap (ArrayMaxSize)', async () => {
    const dto = plainToInstance(ReorderStopsDto, { stops: makeStops(101) });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'stops')).toBe(true);
  });

  it('accepts a stops array at the boundary (100)', async () => {
    const dto = plainToInstance(ReorderStopsDto, { stops: makeStops(100) });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'stops')).toBe(false);
  });
});

describe('ReorderStopsDto duplicates and free-text caps', () => {
  const A = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
  const B = 'b1b2c3d4-e5f6-7890-abcd-ef1234567890';
  const invalid = async (stops: unknown[]) =>
    (await validate(plainToInstance(ReorderStopsDto, { stops }))).length > 0;

  it('rejects a repeated stopId', async () => {
    expect(
      await invalid([
        { stopId: A, order: 1 },
        { stopId: A, order: 2 },
      ]),
    ).toBe(true);
  });

  it('rejects a repeated order', async () => {
    expect(
      await invalid([
        { stopId: A, order: 1 },
        { stopId: B, order: 1 },
      ]),
    ).toBe(true);
  });

  it('accepts distinct stops with distinct orders', async () => {
    expect(
      await invalid([
        { stopId: A, order: 1 },
        { stopId: B, order: 2 },
      ]),
    ).toBe(false);
  });

  it('caps notes, description and location_description', async () => {
    const base = {
      vehicle_registration: 'KAA 123B',
      vehicle_type: 'bus',
      capacity: 30,
      organization_id: A,
      intent_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567891',
    };
    const long = (n: number) => 'x'.repeat(n);
    const bad = async (cls: new () => object, body: object) =>
      (await validate(plainToInstance(cls, body))).map((e) => e.property);
    expect(await bad(CreateVehicleDto, { ...base, notes: long(2001) })).toEqual(
      ['notes'],
    );
    expect(await bad(CreateVehicleDto, { ...base, notes: long(2000) })).toEqual(
      [],
    );
    expect(
      await bad(CreateRouteStopDto, {
        stop_name: 's',
        stop_order: 1,
        location_description: long(501),
      }),
    ).toContain('location_description');
  });
});

describe('BPA-TRANSPORT vehicle evidence and trip assignment DTOs', () => {
  const UUID = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
  const props = async (cls: any, plain: Record<string, unknown>) =>
    (await validate(plainToInstance(cls, plain))).map((e) => e.property);
  const vehicle = {
    vehicle_registration: 'KAA 123B',
    vehicle_type: 'bus',
    capacity: 30,
    organization_id: UUID,
    intent_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567891',
  };

  it('validates nested safety evidence on create and update', async () => {
    const evidence = [
      {
        kind: 'insurance',
        expires_at: '2027-01-15T00:00:00.000Z',
        reference: 'policy-1',
      },
      { kind: 'capacity', reference: 'plate-30' },
    ];
    expect(await props(CreateVehicleDto, { ...vehicle, evidence })).toEqual([]);
    expect(
      await props(UpdateVehicleDto, { intent_id: vehicle.intent_id, evidence }),
    ).toEqual([]);
    expect(
      await props(CreateVehicleDto, {
        ...vehicle,
        evidence: [{ kind: 'Insurance!', reference: '' }],
      }),
    ).toContain('evidence');
    expect(
      await props(CreateVehicleDto, {
        ...vehicle,
        evidence: [{ kind: 'insurance', reference: '   ' }],
      }),
    ).toContain('evidence');
    expect(
      await props(CreateVehicleDto, {
        ...vehicle,
        evidence: [{ kind: 'insurance', expires_at: 'soon', reference: 'x' }],
      }),
    ).toContain('evidence');
    expect(
      await props(CreateVehicleDto, {
        ...vehicle,
        evidence: Array.from({ length: 21 }, () => ({
          kind: 'insurance',
          reference: 'x',
        })),
      }),
    ).toContain('evidence');
    expect(
      await props(UpdateVehicleDto, {
        intent_id: vehicle.intent_id,
        evidence: 'insurance',
      }),
    ).toContain('evidence');
  });

  it('publishes the evidence array type for both vehicle schemas', () => {
    for (const cls of [CreateVehicleDto, UpdateVehicleDto]) {
      const meta = Reflect.getMetadata(
        'swagger/apiModelProperties',
        cls.prototype,
        'evidence',
      );
      expect(meta.type()).toEqual([VehicleEvidenceDto]);
    }
  });

  it('requires a route for a route assignment and consent plus intent for a trip assignment', async () => {
    expect(
      await props(AssignStudentDto, { studentId: UUID, routeId: UUID }),
    ).toEqual([]);
    expect(await props(AssignStudentDto, { studentId: UUID })).toContain(
      'routeId',
    );
    expect(
      await props(AssignStudentDto, {
        studentId: UUID,
        tripId: UUID,
        consentRef: 'consent-1',
        intentId: UUID,
      }),
    ).toEqual([]);
    expect(
      await props(AssignStudentDto, {
        studentId: UUID,
        tripId: UUID,
        consentRef: '  ',
        intentId: UUID,
      }),
    ).toEqual(['consentRef']);
    expect(
      (await props(AssignStudentDto, { studentId: UUID, tripId: UUID })).sort(),
    ).toEqual(['consentRef', 'intentId']);
    expect(
      await props(AssignStudentDto, {
        studentId: UUID,
        tripId: UUID,
        consentRef: 'c'.repeat(101),
        intentId: 'x',
      }),
    ).toEqual(expect.arrayContaining(['consentRef', 'intentId']));
  });

  it('treats a null tripId as absent and validates a routeId whenever it is sent', async () => {
    expect(
      await props(AssignStudentDto, {
        studentId: UUID,
        tripId: null,
        consentRef: 'c',
        intentId: UUID,
      }),
    ).toContain('routeId');
    expect(
      await props(AssignStudentDto, {
        studentId: UUID,
        tripId: UUID,
        routeId: 'garbage',
        consentRef: 'c',
        intentId: UUID,
      }),
    ).toEqual(['routeId']);
  });
});
