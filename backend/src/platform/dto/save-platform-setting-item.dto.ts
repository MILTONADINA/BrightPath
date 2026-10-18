import { ApiProperty } from '@nestjs/swagger';
import { IsDefined, IsObject } from 'class-validator';

/** Body for atomic item-level mutations inside an array-valued setting. */
export class SavePlatformSettingItemDto {
  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsDefined()
  @IsObject()
  item!: Record<string, unknown>;
}
