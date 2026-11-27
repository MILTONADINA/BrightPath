import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import {
  CreateEquipmentDto,
  CreateChemicalDto,
  CreateMaintenanceDto,
  UpdateChemicalDto,
} from './lab.dto';

async function errorsFor<T extends object>(
  cls: new () => T,
  payload: Record<string, unknown>,
) {
  const dto = plainToInstance(cls, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.flatMap((e) =>
    Object.keys(e.constraints ?? {}).map(() => e.property),
  );
}

const EQUIPMENT = '11111111-1111-4111-8111-111111111111';

describe('CreateEquipmentDto free-text bounds (R34-01 sibling)', () => {
  const base = { name: 'Microscope', asset_code: 'LAB-001' };

  it('accepts a minimal valid payload', async () => {
    expect(await errorsFor(CreateEquipmentDto, base)).toEqual([]);
  });

  it('rejects an over-length asset_code (>100)', async () => {
    expect(
      await errorsFor(CreateEquipmentDto, {
        ...base,
        asset_code: 'a'.repeat(101),
      }),
    ).toContain('asset_code');
  });

  it('rejects an over-length category (>100)', async () => {
    expect(
      await errorsFor(CreateEquipmentDto, {
        ...base,
        category: 'a'.repeat(101),
      }),
    ).toContain('category');
  });

  it('rejects an over-length status (>100)', async () => {
    expect(
      await errorsFor(CreateEquipmentDto, { ...base, status: 'a'.repeat(101) }),
    ).toContain('status');
  });

  it('rejects an over-length location (>200)', async () => {
    expect(
      await errorsFor(CreateEquipmentDto, {
        ...base,
        location: 'a'.repeat(201),
      }),
    ).toContain('location');
  });

  it('rejects over-length notes (>5000)', async () => {
    expect(
      await errorsFor(CreateEquipmentDto, { ...base, notes: 'a'.repeat(5001) }),
    ).toContain('notes');
  });

  it('rejects a negative purchase_price (@Min(0))', async () => {
    expect(
      await errorsFor(CreateEquipmentDto, { ...base, purchase_price: -1 }),
    ).toContain('purchase_price');
  });
});

describe('CreateChemicalDto free-text bounds', () => {
  const base = { name: 'Hydrochloric Acid' };

  it('rejects an over-length hazard_class (>100)', async () => {
    expect(
      await errorsFor(CreateChemicalDto, {
        ...base,
        hazard_class: 'a'.repeat(101),
      }),
    ).toContain('hazard_class');
  });

  it('rejects over-length storage_requirements (>5000)', async () => {
    expect(
      await errorsFor(CreateChemicalDto, {
        ...base,
        storage_requirements: 'a'.repeat(5001),
      }),
    ).toContain('storage_requirements');
  });

  it('rejects a negative quantity (@Min(0)) — would corrupt low-stock filter', async () => {
    expect(
      await errorsFor(CreateChemicalDto, { ...base, quantity: -5 }),
    ).toContain('quantity');
  });
});

describe('UpdateChemicalDto numeric bounds', () => {
  it('rejects a negative quantity (@Min(0))', async () => {
    expect(await errorsFor(UpdateChemicalDto, { quantity: -5 })).toContain(
      'quantity',
    );
  });
});

describe('CreateMaintenanceDto free-text bounds', () => {
  const base = {
    equipment_id: EQUIPMENT,
    type: 'calibration',
    scheduled_date: '2026-06-14',
  };

  it('rejects an over-length type (>100)', async () => {
    expect(
      await errorsFor(CreateMaintenanceDto, {
        ...base,
        type: 'a'.repeat(101),
      }),
    ).toContain('type');
  });

  it('rejects over-length description (>5000)', async () => {
    expect(
      await errorsFor(CreateMaintenanceDto, {
        ...base,
        description: 'a'.repeat(5001),
      }),
    ).toContain('description');
  });

  it('rejects a numeric cost before it can cross an IEEE-754 boundary', async () => {
    expect(
      await errorsFor(CreateMaintenanceDto, { ...base, cost: -1 }),
    ).toContain('cost');
    expect(
      await errorsFor(CreateMaintenanceDto, { ...base, cost: 5000.25 }),
    ).toContain('cost');
  });

  it('accepts an exact cost string up to the Decimal(10,2) column bound', async () => {
    const dto = plainToInstance(CreateMaintenanceDto, {
      ...base,
      cost: '99999999.99',
    });

    expect(await validate(dto)).toEqual([]);
    expect(dto.cost).toBe('99999999.99');
  });

  it('rejects excess precision and values above the Decimal(10,2) bound', async () => {
    expect(
      await errorsFor(CreateMaintenanceDto, { ...base, cost: '1.001' }),
    ).toContain('cost');
    expect(
      await errorsFor(CreateMaintenanceDto, { ...base, cost: '100000000.00' }),
    ).toContain('cost');
  });
});

// ===========================================================================
// F0914 — date-only payloads must survive the DTO *and* Prisma
// ===========================================================================
// The lab date columns are `DateTime @db.Date` (calendar days) and the
// controllers spread the validated DTO straight into Prisma. `@IsDateString()`
// accepted the `YYYY-MM-DD` a `<input type="date">` submits, but Prisma rejects
// a date-only string, so POST /lab/maintenance 400d with nothing written.
describe('F0914: date-only input normalises to UTC midnight', () => {
  const EQUIPMENT_ID = '11111111-1111-4111-8111-111111111111';

  const instanceOf = async <T extends object>(
    cls: new () => T,
    payload: Record<string, unknown>,
  ): Promise<T> => {
    const dto = plainToInstance(cls, payload);
    expect(await validate(dto)).toEqual([]);
    return dto;
  };

  it('R-F0914-maintenance-scheduled-date: "2026-08-15" becomes a full ISO instant', async () => {
    const dto = await instanceOf(CreateMaintenanceDto, {
      equipment_id: EQUIPMENT_ID,
      type: 'calibration',
      scheduled_date: '2026-08-15',
    });
    expect(dto.scheduled_date).toBe('2026-08-15T00:00:00.000Z');
  });

  it('R-F0914-equipment-dates: every @db.Date equipment field normalises', async () => {
    const dto = await instanceOf(CreateEquipmentDto, {
      name: 'Microscope',
      asset_code: 'LAB-001',
      purchase_date: '2026-01-02',
      warranty_expiry: '2027-01-02',
      last_maintenance: '2026-06-14',
      next_maintenance_due: '2026-12-14',
    });
    expect(dto.purchase_date).toBe('2026-01-02T00:00:00.000Z');
    expect(dto.warranty_expiry).toBe('2027-01-02T00:00:00.000Z');
    expect(dto.last_maintenance).toBe('2026-06-14T00:00:00.000Z');
    expect(dto.next_maintenance_due).toBe('2026-12-14T00:00:00.000Z');
  });

  it('R-F0914-chemical-expiry: create + update expiry_date both normalise', async () => {
    const created = await instanceOf(CreateChemicalDto, {
      name: 'Hydrochloric Acid',
      expiry_date: '2026-09-30',
    });
    expect(created.expiry_date).toBe('2026-09-30T00:00:00.000Z');

    const updated = await instanceOf(UpdateChemicalDto, {
      expiry_date: '2026-09-30',
    });
    expect(updated.expiry_date).toBe('2026-09-30T00:00:00.000Z');
  });

  // ---- PRESERVATION ----
  it('P-F0914-still-rejects-garbage: a non-date string is still a 400', async () => {
    expect(
      await errorsFor(CreateMaintenanceDto, {
        equipment_id: EQUIPMENT_ID,
        type: 'calibration',
        scheduled_date: 'next tuesday',
      }),
    ).toContain('scheduled_date');
  });

  it('P-F0914-optional-dates-stay-absent', async () => {
    const dto = await instanceOf(CreateEquipmentDto, {
      name: 'Microscope',
      asset_code: 'LAB-001',
    });
    expect(dto.purchase_date).toBeUndefined();
    expect(dto.warranty_expiry).toBeUndefined();
    expect(dto.next_maintenance_due).toBeUndefined();
  });

  it('P-F0914-full-iso-input-still-accepted', async () => {
    const dto = await instanceOf(CreateMaintenanceDto, {
      equipment_id: EQUIPMENT_ID,
      type: 'calibration',
      scheduled_date: '2026-08-15T09:30:00.000Z',
    });
    expect(dto.scheduled_date).toBe('2026-08-15T00:00:00.000Z');
  });
});

// ===========================================================================
// F0914 — proof at the real Prisma boundary (no database needed)
// ===========================================================================
// Prisma validates DateTime inputs CLIENT-SIDE, before any connection attempt,
// so pointing the adapter at an unreachable port separates "the value is
// invalid" from "the database is unreachable". A date-only string never gets
// past validation; the DTO's normalised value does.
describe('F0914: Prisma client-side DateTime validation', () => {
  const TENANT = '33333333-3333-4333-8333-333333333333';
  const EQUIPMENT_ID = '11111111-1111-4111-8111-111111111111';
  let pool: Pool;
  let prisma: PrismaClient;

  beforeAll(() => {
    pool = new Pool({
      connectionString: 'postgresql://unused:unused@127.0.0.1:1/unused',
      connectionTimeoutMillis: 1000,
    });
    pool.on('error', () => undefined);
    prisma = new PrismaClient({
      adapter: new PrismaPg(pool, { schema: 'public' }),
    });
  });

  afterAll(async () => {
    await prisma.$disconnect().catch(() => undefined);
    await pool.end().catch(() => undefined);
  });

  /** Name of the error class Prisma raises for this scheduled_date. */
  const outcomeFor = async (scheduledDate: unknown): Promise<string> => {
    try {
      await prisma.lab_maintenance.create({
        data: {
          tenant_id: TENANT,
          equipment_id: EQUIPMENT_ID,
          type: 'calibration',
          scheduled_date: scheduledDate as string,
        },
      });
      return 'NO_ERROR';
    } catch (error) {
      return (error as Error).constructor.name;
    }
  };

  it('control: the raw "YYYY-MM-DD" a date picker submits is refused by Prisma', async () => {
    expect(await outcomeFor('2026-08-15')).toBe('PrismaClientValidationError');
  });

  it('R-F0914-prisma-accepts-dto-output: the validated DTO value clears Prisma validation', async () => {
    const dto = plainToInstance(CreateMaintenanceDto, {
      equipment_id: EQUIPMENT_ID,
      type: 'calibration',
      scheduled_date: '2026-08-15',
    });
    expect(await validate(dto)).toEqual([]);

    const outcome = await outcomeFor(dto.scheduled_date);

    // It got past client-side validation and failed only on the unreachable DB.
    expect(outcome).not.toBe('PrismaClientValidationError');
    expect(outcome).not.toBe('NO_ERROR');
  }, 20000);
});
