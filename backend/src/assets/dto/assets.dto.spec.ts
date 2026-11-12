import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  AssignAssetDto,
  AssetTransferItemDto,
  CreateAssetDto,
  CreateAssetCategoryDto,
  UpdateAssetCategoryDto,
  CreateInventoryItemDto,
  TransferAssetsDto,
  UpdateAssetDto,
  UpdateInventoryItemDto,
} from './assets.dto';

const UUID = '11111111-2222-4333-8444-555555555555';

describe('CreateAssetDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateAssetDto, { asset_name: 'Projector' });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without asset_name', async () => {
    const dto = plainToInstance(CreateAssetDto, {});
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe('CreateAssetCategoryDto', () => {
  it('should pass with valid category_name', async () => {
    const dto = plainToInstance(CreateAssetCategoryDto, {
      category_name: 'Furniture',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});

// F-020: TransferAssetsDto.transfers is now bounded 1..100. An empty array is
// rejected (@ArrayMinSize) and an array above 100 is rejected (@ArrayMaxSize),
// so one request cannot run thousands of per-row queries.
describe('TransferAssetsDto array caps (F-020)', () => {
  function makeTransfers(n: number) {
    return Array.from({ length: n }, () => ({
      asset_id: UUID,
      to_user: UUID,
    }));
  }

  it('rejects an empty transfers array (ArrayMinSize)', async () => {
    const dto = plainToInstance(TransferAssetsDto, { transfers: [] });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'transfers')).toBe(true);
  });

  it('rejects a transfers array above the 100 cap (ArrayMaxSize)', async () => {
    const dto = plainToInstance(TransferAssetsDto, {
      transfers: makeTransfers(101),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'transfers')).toBe(true);
  });

  it('accepts a transfers array at the boundary (100)', async () => {
    const dto = plainToInstance(TransferAssetsDto, {
      transfers: makeTransfers(100),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'transfers')).toBe(false);
  });

  it('accepts a single valid transfer', async () => {
    const dto = plainToInstance(TransferAssetsDto, {
      transfers: makeTransfers(1),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'transfers')).toBe(false);
  });
});

// R14-07: inventory quantity/unit_price/reorder_level (and asset purchase_price/
// current_value) must reject negatives so stock-level and value rollups cannot be
// corrupted. quantity/reorder_level are whole counts (@IsInt); unit_price is
// money and therefore an exact decimal STRING (@IsExactMoney) — a JSON number
// would be parsed through IEEE-754 before any validator sees it, so it is
// rejected outright rather than bounded.
describe('CreateInventoryItemDto numeric bounds (R14-07)', () => {
  const base = { item_name: 'Reams' };

  it('passes with valid non-negative values', async () => {
    const dto = plainToInstance(CreateInventoryItemDto, {
      ...base,
      quantity: 50,
      unit_price: '450.00',
      reorder_level: 10,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a float unit_price — money never rides in as a number', async () => {
    const dto = plainToInstance(CreateInventoryItemDto, {
      ...base,
      quantity: 50,
      unit_price: 450,
      reorder_level: 10,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'unit_price')).toBe(true);
  });

  it('rejects a negative quantity', async () => {
    const dto = plainToInstance(CreateInventoryItemDto, {
      ...base,
      quantity: -1,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'quantity')).toBe(true);
  });

  it('rejects a fractional quantity (count must be an integer)', async () => {
    const dto = plainToInstance(CreateInventoryItemDto, {
      ...base,
      quantity: 2.5,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'quantity')).toBe(true);
  });

  it('rejects a negative unit_price', async () => {
    const dto = plainToInstance(CreateInventoryItemDto, {
      ...base,
      unit_price: '-0.01',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'unit_price')).toBe(true);
  });

  it('rejects a negative reorder_level', async () => {
    const dto = plainToInstance(CreateInventoryItemDto, {
      ...base,
      reorder_level: -5,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'reorder_level')).toBe(true);
  });
});

describe('UpdateInventoryItemDto numeric bounds (R14-07)', () => {
  it('rejects negative quantity / unit_price / reorder_level', async () => {
    const dto = plainToInstance(UpdateInventoryItemDto, {
      quantity: -1,
      unit_price: '-1',
      reorder_level: -1,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'quantity')).toBe(true);
    expect(errors.some((e) => e.property === 'unit_price')).toBe(true);
    expect(errors.some((e) => e.property === 'reorder_level')).toBe(true);
  });

  it('accepts an empty (no-op) update', async () => {
    const dto = plainToInstance(UpdateInventoryItemDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });
});

describe('CreateAssetDto money bounds (R14-07 sweep)', () => {
  it('rejects negative purchase_price', async () => {
    const dto = plainToInstance(CreateAssetDto, {
      asset_name: 'Projector',
      purchase_price: '-100',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'purchase_price')).toBe(true);
  });

  // Money columns are @db.Decimal(12,2) — reject sub-cent precision so a value
  // like 12.345 cannot silently round on persist.
  it('rejects sub-cent purchase_price (>2 decimals)', async () => {
    const dto = plainToInstance(CreateAssetDto, {
      asset_name: 'Projector',
      purchase_price: '12.345',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'purchase_price')).toBe(true);
  });

  it('accepts purchase_price with exactly 2 decimals', async () => {
    const dto = plainToInstance(CreateAssetDto, {
      asset_name: 'Projector',
      purchase_price: '12.34',
      purchase_currency: 'USD',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects float purchase_price (money is a decimal string)', async () => {
    const dto = plainToInstance(CreateAssetDto, {
      asset_name: 'Projector',
      purchase_price: 12.34,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'purchase_price')).toBe(true);
  });
});

// FR-005 (BP-BLUEPRINT-0751-001): carrying value is derived from transactions
// and evidence is a private file reference. The DTOs must refuse client-written
// `current_value` and `photo_url` (and the other derived keys) as unknown
// properties under the global whitelist + forbidNonWhitelisted pipe.
describe('FR-005 BP-BLUEPRINT-0751-001: client cannot write current_value or photo_url', () => {
  const strict = { whitelist: true, forbidNonWhitelisted: true };
  const refused = (errors: { property: string }[], property: string) =>
    errors.some((e) => e.property === property);

  it('CreateAssetDto refuses current_value and photo_url', async () => {
    const dto = plainToInstance(CreateAssetDto, {
      asset_name: 'Projector',
      current_value: '1.00',
      photo_url: 'https://example.com/p.jpg',
    });
    const errors = await validate(dto, strict);
    expect(refused(errors, 'current_value')).toBe(true);
    expect(refused(errors, 'photo_url')).toBe(true);
  });

  it('UpdateAssetDto refuses current_value and photo_url', async () => {
    const dto = plainToInstance(UpdateAssetDto, {
      current_value: '1.00',
      photo_url: 'https://example.com/p.jpg',
    });
    const errors = await validate(dto, strict);
    expect(refused(errors, 'current_value')).toBe(true);
    expect(refused(errors, 'photo_url')).toBe(true);
  });

  it('UpdateAssetDto still accepts a valid update without derived fields', async () => {
    // FR-004 (feature-59): location is append-only, so the valid in-place
    // update carries an ordinary identity field.
    const dto = plainToInstance(UpdateAssetDto, { asset_name: 'Room 201 PC' });
    expect(await validate(dto, strict)).toHaveLength(0);
  });
});

// FR-001 (BP-BLUEPRINT-0749-001): a category's class is drawn from the closed
// vocabulary; anything else is refused before the service runs.
describe('FR-001 BP-BLUEPRINT-0749-001: category asset_class_code is a closed vocabulary', () => {
  it('accepts a class from the closed vocabulary', async () => {
    const dto = plainToInstance(CreateAssetCategoryDto, {
      category_name: 'Chairs',
      asset_class_code: 'ORDINARY_FURNITURE',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('refuses a class outside the closed vocabulary', async () => {
    const dto = plainToInstance(CreateAssetCategoryDto, {
      category_name: 'Mystery',
      asset_class_code: 'ANYTHING',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'asset_class_code')).toBe(true);
  });
});

// FR-003 (BP-BLUEPRINT-0750-001): the category policy fields are validated at
// the ValidationPipe; the currency is canonical ISO-4217 and never defaulted.
describe('FR-003 BP-BLUEPRINT-0750-001: category policy fields are validated', () => {
  it('accepts a complete policy on create', async () => {
    const dto = plainToInstance(CreateAssetCategoryDto, {
      category_name: 'Chairs',
      measure_unit: 'each',
      valuation_currency: 'ZAR',
      maintenance_rule: 'annual-inspection',
      data_class: 'business-record',
      effective_from: '2026-01-01',
      effective_to: '2027-01-01',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('refuses a non-ISO-4217 valuation currency', async () => {
    const dto = plainToInstance(CreateAssetCategoryDto, {
      category_name: 'Chairs',
      valuation_currency: 'zar',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'valuation_currency')).toBe(true);
  });

  it('refuses a malformed effective window date on update', async () => {
    const dto = plainToInstance(UpdateAssetCategoryDto, {
      effective_from: 'not-a-date',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'effective_from')).toBe(true);
  });
});

// FR-004 (BP-BLUEPRINT-0751-001): barcode is a bounded school-scoped identity
// string accepted on create and update.
describe('FR-004 BP-BLUEPRINT-0751-001: barcode is a bounded identity string', () => {
  it('accepts a barcode on create and on update', async () => {
    const created = plainToInstance(CreateAssetDto, {
      asset_name: 'Projector',
      barcode: 'BC-100',
    });
    const updated = plainToInstance(UpdateAssetDto, { barcode: 'BC-100' });
    expect(await validate(created)).toHaveLength(0);
    expect(await validate(updated)).toHaveLength(0);
  });

  it('refuses a barcode longer than 255 characters', async () => {
    const dto = plainToInstance(CreateAssetDto, {
      asset_name: 'Projector',
      barcode: 'B'.repeat(256),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'barcode')).toBe(true);
  });
});

// FR-015 (BP-BLUEPRINT-0751-001): a purchase price carries its own ISO-4217
// currency on the same request; a price without one is refused, never defaulted.
describe('FR-015 BP-BLUEPRINT-0751-001: purchase price carries its currency', () => {
  it('refuses a purchase_price with no purchase_currency', async () => {
    const dto = plainToInstance(CreateAssetDto, {
      asset_name: 'Projector',
      purchase_price: '12.34',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'purchase_currency')).toBe(true);
  });

  it.each(['usd', 'US', 'USDX', 'U5D'])(
    'refuses a non-canonical purchase_currency %s',
    async (code) => {
      const dto = plainToInstance(CreateAssetDto, {
        asset_name: 'Projector',
        purchase_price: '12.34',
        purchase_currency: code,
      });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'purchase_currency')).toBe(true);
    },
  );

  it('accepts a canonical ISO-4217 code with a price', async () => {
    const dto = plainToInstance(CreateAssetDto, {
      asset_name: 'Projector',
      purchase_price: '12.34',
      purchase_currency: 'ZAR',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('accepts a register entry with no money at all', async () => {
    const dto = plainToInstance(CreateAssetDto, { asset_name: 'Projector' });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('UpdateAssetDto refuses a price update without a currency', async () => {
    const dto = plainToInstance(UpdateAssetDto, { purchase_price: '5.00' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'purchase_currency')).toBe(true);
  });
});

// A malformed staff id (assigned_to / to_user) previously passed @IsString and
// reached a Prisma `where: { id }` on a @db.Uuid column, so Postgres' uuid cast
// (P2023) surfaced as an HTTP 500. @IsUUID rejects it at the ValidationPipe (400).
describe('AssignAssetDto.assigned_to is a UUID', () => {
  it('rejects a non-UUID assigned_to', async () => {
    const dto = plainToInstance(AssignAssetDto, { assigned_to: 'user-1' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'assigned_to')).toBe(true);
  });

  it('accepts a valid UUID assigned_to', async () => {
    const dto = plainToInstance(AssignAssetDto, { assigned_to: UUID });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'assigned_to')).toBe(false);
  });
});

describe('AssetTransferItemDto.to_user is a UUID', () => {
  it('rejects a non-UUID to_user', async () => {
    const dto = plainToInstance(AssetTransferItemDto, {
      asset_id: UUID,
      to_user: 'user-1',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'to_user')).toBe(true);
  });

  it('accepts a valid UUID to_user', async () => {
    const dto = plainToInstance(AssetTransferItemDto, {
      asset_id: UUID,
      to_user: UUID,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'to_user')).toBe(false);
  });
});

describe('UpdateAssetDto money bounds', () => {
  it('rejects sub-cent purchase_price (>2 decimals)', async () => {
    const dto = plainToInstance(UpdateAssetDto, {
      purchase_price: 100.001,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'purchase_price')).toBe(true);
  });

  it('accepts an empty (no-op) update', async () => {
    const dto = plainToInstance(UpdateAssetDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });
});
