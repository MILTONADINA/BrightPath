import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/** Publish a new class/cohort in exactly one published academic period (FR-005). */
export class RecordBoundaryCohortPublishDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same version',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Published calendar version (the academic period)',
  })
  @IsUUID()
  calendar_version_id!: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @ApiProperty({
    pattern: '^[A-Za-z0-9_-]{1,32}$',
    description: 'Code of an active grade level of this school',
  })
  @Matches(/^[A-Za-z0-9_-]{1,32}$/)
  level_code!: string;

  @ApiProperty({ minimum: 1, maximum: 5000 })
  @IsInt()
  @Min(1)
  @Max(5000)
  capacity!: number;
}

/** Supersede the current version of one cohort identity (FR-005). */
export class RecordBoundaryCohortSupersedeDto extends RecordBoundaryCohortPublishDto {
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

export class RecordBoundaryCohortListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  calendar_version_id?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Cursor: id of the last item of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class RecordBoundaryCohortViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) cohort_key!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ format: 'uuid' }) calendar_version_id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() level_code!: string;
  @ApiProperty() capacity!: number;
  @ApiProperty({ enum: ['published', 'superseded'] }) status!: string;
  @ApiProperty() published_at!: string;
  @ApiProperty({
    enum: ['DERIVED', 'SKIPPED_NO_ACTIVE_GRADE_LEVEL'],
    nullable: true,
    type: String,
    description:
      'Whether this current version has its class; SKIPPED_NO_ACTIVE_GRADE_LEVEL until an active grade level of the code exists and a version is published; null on a superseded version',
  })
  class_derivation!: string | null;
}
