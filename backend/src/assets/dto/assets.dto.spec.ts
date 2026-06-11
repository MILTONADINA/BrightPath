import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateAssetDto,
  CreateAssetCategoryDto,
  TransferAssetsDto,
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
      to_user: 'user-1',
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
