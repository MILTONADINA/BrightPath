import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  MinLength,
  Min,
  IsIn,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const LIBRARY_COPY_CONDITIONS = [
  'good',
  'fair',
  'poor',
  'damaged',
] as const;

/**
 * US-23.2 / BP-LIBRARY-COPY-REGISTER-001 (FR-002): a physical copy is registered
 * against one title in one school. The school may be omitted (stamped from the
 * caller's role scope) but a supplied school is checked against the caller.
 */
export class RegisterLibraryCopyDto {
  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
  @ApiPropertyOptional({
    description: 'Acquiring school (organization) ID',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiProperty({
    description: 'Catalogue title this copy embodies',
    format: 'uuid',
  })
  @IsUUID()
  title_id!: string;

  @ApiProperty({
    description:
      'School-local copy identifier, unique within tenant and school',
    maxLength: 100,
    example: 'C-001',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @Matches(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/)
  copy_identifier!: string;

  @ApiPropertyOptional({ enum: LIBRARY_COPY_CONDITIONS, default: 'good' })
  @IsOptional()
  @IsIn(LIBRARY_COPY_CONDITIONS)
  condition?: (typeof LIBRARY_COPY_CONDITIONS)[number];
}

/** Retirement names the custody version the caller saw (compare-and-set). */
export class RetireLibraryCopyDto {
  @ApiProperty({
    description: 'Client intent ID (FR-003); a retry reuses this value',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
  @ApiProperty({
    description: 'Custody version the caller last read',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(1000000)
  expected_version!: number;
}
