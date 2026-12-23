import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  Matches,
} from 'class-validator';

/**
 * Feature 55 GR-05. References only: `keyRefs` name where a secret lives. There
 * is no field for a secret, and unknown fields are refused. The target tenant
 * and school are not body fields (feature 53 FR-004).
 */
export class DraftCallbackAccountDto {
  @ApiProperty()
  @Matches(/^[a-z][a-z0-9_.-]{0,95}$/)
  providerOperation!: string;

  @ApiProperty({ enum: ['sandbox', 'production'] })
  @IsIn(['sandbox', 'production'])
  environment!: 'sandbox' | 'production';

  @ApiProperty()
  @Matches(/^[A-Za-z0-9_.:-]{1,128}$/)
  providerAccountRef!: string;

  @ApiProperty({ type: [String], maxItems: 2 })
  @IsArray()
  @ArrayMaxSize(2)
  @ArrayUnique()
  @Matches(/^[a-z][a-z0-9_.-]{0,63}$/, { each: true })
  keyRefs!: string[];

  @ApiProperty({ description: 'false retires the route' })
  @IsBoolean()
  enabled!: boolean;
}
