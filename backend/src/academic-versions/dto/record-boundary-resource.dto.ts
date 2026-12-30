import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { IsCalendarDate } from '../../attendance/dto/is-calendar-date.validator';

const CODE = /^[a-z0-9_]{1,40}$/;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** One weekly availability window, school-local time (FR-037). */
export class RecordBoundaryResourceWindowDto {
  @ApiProperty({
    minimum: 1,
    maximum: 7,
    description: 'ISO weekday, 1 = Monday',
  })
  @IsInt()
  @Min(1)
  @Max(7)
  weekday!: number;

  @ApiProperty({ example: '07:30' })
  @Matches(HHMM)
  starts_at!: string;

  @ApiProperty({ example: '16:00' })
  @Matches(HHMM)
  ends_at!: string;
}

/**
 * A declared safety assertion. Recording it never certifies anything: it is stored
 * and shown as UNVERIFIED (or EXPIRED) and cannot satisfy the separate booking or
 * publication safety gate (FR-038).
 */
export class RecordBoundaryResourceSafetyDto {
  @ApiProperty({ pattern: CODE.source, example: 'fire_exit_inspection' })
  @Matches(CODE)
  kind!: string;

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Reference to the evidence the editor holds',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  evidence_ref?: string;

  @ApiPropertyOptional({
    example: '2027-12-31',
    description: 'Day after which the assertion is expired',
  })
  @IsOptional()
  @IsCalendarDate()
  expires_on?: string;
}

export class RecordBoundaryResourcePublishDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a retry returns the same version',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ pattern: CODE.source, example: 'classroom' })
  @Matches(CODE)
  resource_kind!: string;

  @ApiProperty({ minimum: 1, maximum: 10000 })
  @IsInt()
  @Min(1)
  @Max(10000)
  capacity!: number;

  @ApiProperty({ example: '2027-01-06' })
  @IsCalendarDate()
  effective_from!: string;

  @ApiProperty({ type: [RecordBoundaryResourceWindowDto] })
  @IsArray()
  @ArrayMaxSize(70)
  @ValidateNested({ each: true })
  @Type(() => RecordBoundaryResourceWindowDto)
  availability!: RecordBoundaryResourceWindowDto[];

  @ApiProperty({
    type: [String],
    description: 'Declared accessibility attribute codes',
  })
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @Matches(CODE, { each: true })
  accessibility!: string[];

  @ApiProperty({ type: [RecordBoundaryResourceSafetyDto] })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => RecordBoundaryResourceSafetyDto)
  safety_assertions!: RecordBoundaryResourceSafetyDto[];

  @ApiProperty({
    maxLength: 500,
    description: 'Where the declared values come from',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  evidence_provenance!: string;
}

export class RecordBoundaryResourceSupersedeDto extends RecordBoundaryResourcePublishDto {
  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Version number the editor reviewed',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version_no!: number;
}

export class RecordBoundaryResourceListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class RecordBoundaryResourceSafetyViewDto {
  @ApiProperty() kind!: string;
  @ApiPropertyOptional({ type: String, nullable: true }) evidence_ref!:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) expires_on!:
    string | null;
  @ApiProperty({ enum: ['UNVERIFIED', 'EXPIRED'] }) label!: string;
  @ApiProperty({
    description: 'Always false: a definition never satisfies the safety gate',
  })
  satisfies_safety_gate!: boolean;
}

export class RecordBoundaryResourceViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) resource_key!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty() name!: string;
  @ApiProperty() resource_kind!: string;
  @ApiProperty() capacity!: number;
  @ApiProperty() effective_from!: string;
  @ApiProperty({ type: [RecordBoundaryResourceWindowDto] })
  availability!: RecordBoundaryResourceWindowDto[];
  @ApiProperty({ type: [String] }) accessibility!: string[];
  @ApiProperty({ type: [RecordBoundaryResourceSafetyViewDto] })
  safety_assertions!: RecordBoundaryResourceSafetyViewDto[];
  @ApiProperty() evidence_provenance!: string;
  @ApiProperty({ enum: ['published', 'superseded'] }) status!: string;
  @ApiProperty() published_at!: string;
  @ApiProperty({
    description: 'Defining a resource never reserves capacity or grants access',
  })
  reserves_capacity!: boolean;
}
