import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateAssetDto, CreateAssetCategoryDto } from './assets.dto';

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

  it('should validate TransferAssetsDto', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const { TransferAssetsDto } = require('./assets.dto');
    const dto = plainToInstance(TransferAssetsDto, { transfers: [] });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
