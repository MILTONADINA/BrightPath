import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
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

  it('rejects a negative cost (@Min(0))', async () => {
    expect(
      await errorsFor(CreateMaintenanceDto, { ...base, cost: -1 }),
    ).toContain('cost');
  });
});
