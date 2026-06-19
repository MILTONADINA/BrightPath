import { IsDefined } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Body for PUT /platform/settings/:key — stores an arbitrary JSON value
 * (object or array) under the given key for the caller's tenant.
 */
export class SavePlatformSettingDto {
  @ApiProperty({
    description:
      'Arbitrary JSON value to persist for this settings key (object or array).',
  })
  @IsDefined()
  value!: unknown;
}
