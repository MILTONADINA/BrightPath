import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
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

/**
 * Cohort (class) version body. A cohort lives in exactly one academic period,
 * the published calendar version it is created under.
 */
export class CohortVersionBodyDto {
  @ApiProperty({
    description: 'Client intent id; a retry with the same id is idempotent',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'School (organization) the cohort belongs to',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Published calendar version (the single academic period)',
    format: 'uuid',
  })
  @IsUUID()
  calendar_version_id!: string;

  @ApiProperty({ description: 'Cohort name', maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @ApiProperty({
    description: 'Level code (letters, digits, _ or -)',
    maxLength: 32,
    example: 'G7',
  })
  @Matches(/^[A-Za-z0-9_-]{1,32}$/)
  level_code!: string;

  @ApiProperty({ description: 'Seat capacity', minimum: 1, maximum: 5000 })
  @IsInt()
  @Min(1)
  @Max(5000)
  capacity!: number;
}

/**
 * Publish body. Publication is state-idempotent (re-publishing a published
 * version is a no-op), so it carries no intent id: the version id is the identity.
 */
export class PublishCohortDto {
  @ApiProperty({
    description: 'School (organization) the cohort belongs to',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;
}

/** Paginated cohort version history (max 100 per page). */
export class ListCohortHistoryQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 50;
}
