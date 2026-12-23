import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const PROGRAMME_KEY = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * FR-019 / BP-TERTIARY-PROGRAMME-VERSION-001: one immutable same-leaf programme
 * draft version. Components name course keys in the same school; each rule
 * reference carries provenance; the effective interval is ordered.
 */
export class CreateProgrammeDraftVersionDto {
  @ApiProperty({ description: 'Idempotency key for this draft intent' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school owning the programme',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'Academic-programmes record this version belongs to: of this school, published, in force and offered',
  })
  @IsUUID()
  academic_program_id!: string;

  @ApiProperty({ maxLength: 64, example: 'BSC-CS' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(PROGRAMME_KEY)
  programme_key!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description:
      'Latest version the author read for this programme key in this school (0 when none exists)',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiPropertyOptional({
    type: [String],
    description: 'Component course keys, all in the same school',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  components?: string[];

  @ApiPropertyOptional({
    type: [String],
    description:
      'Rule provenance references, one per rule; a blank entry is refused as missing provenance',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(256, { each: true })
  rule_provenance?: string[];

  @ApiProperty({
    example: '2027-01-01',
    description: 'Effective start (YYYY-MM-DD)',
  })
  @Matches(ISO_DATE)
  effective_from!: string;

  @ApiPropertyOptional({
    example: '2027-12-31',
    description: 'Effective end (YYYY-MM-DD); must not precede effective_from',
  })
  @IsOptional()
  @Matches(ISO_DATE)
  effective_to?: string;
}
