import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { defaultMetadataStorage } from 'class-transformer/cjs/storage';
import {
  ReleaseControlActivateDto,
  ReleaseControlReceiptQueryDto,
} from './release-control.dto';

describe('release control dto thunks', () => {
  it('coerces generation and page limit', () => {
    const activate = plainToInstance(ReleaseControlActivateDto, {
      intent_id: '11111111-1111-4111-8111-111111111111',
      manifest_id: 'rel-1',
      expected_prior_generation: '2',
    });
    expect(activate.expected_prior_generation).toBe(2);
    const page = plainToInstance(ReleaseControlReceiptQueryDto, {
      limit: '10',
    });
    expect(page.limit).toBe(10);
    expect(
      defaultMetadataStorage
        .findTypeMetadata(
          ReleaseControlActivateDto,
          'expected_prior_generation',
        )
        ?.typeFunction({
          object: activate,
          property: 'expected_prior_generation',
        }),
    ).toBe(Number);
    expect(
      defaultMetadataStorage
        .findTypeMetadata(ReleaseControlReceiptQueryDto, 'limit')
        ?.typeFunction({
          object: page,
          property: 'limit',
        }),
    ).toBe(Number);
  });
});
