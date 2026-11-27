import {
  IsInt,
  IsUUID,
  IsString,
  IsOptional,
  IsIn,
  IsISO8601,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Log a patrol round. The officer (officer_id) and tenant are always derived
 * from the JWT, never trusted from the body. `id` is required so every offline
 * create has a stable replay identity even when the response is lost.
 */
export class CreateSecurityRoundDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client-supplied id (offline idempotency)',
  })
  @IsUUID()
  id!: string;

  @ApiProperty({ description: 'Checkpoint patrolled', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  checkpoint!: string;

  @ApiPropertyOptional({ enum: ['clear', 'issue'] })
  @IsOptional()
  @IsIn(['clear', 'issue'])
  status?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

/** Offset controls implemented by both security list services. */
export class SecurityOffsetQueryDto {
  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => Number.parseInt(String(value), 10))
  limit?: number = 25;

  @ApiPropertyOptional({ minimum: 1, maximum: 100000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  @Transform(({ value }) => Number.parseInt(String(value), 10))
  page?: number;
}

/** List filter for patrol rounds (offset-paginated). */
export class RoundQueryDto extends SecurityOffsetQueryDto {}

/**
 * Report a security incident. The reporter (reported_by) and tenant are always
 * derived from the JWT, never trusted from the body. `id` is required so every
 * offline create has a stable replay identity even when the response is lost.
 */
export class CreateIncidentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client-supplied id (offline idempotency)',
  })
  @IsUUID()
  id!: string;

  @ApiProperty({ description: 'Incident type' })
  @IsString()
  @MaxLength(255)
  incident_type!: string;

  @ApiProperty({ enum: ['low', 'medium', 'high', 'critical'] })
  @IsIn(['low', 'medium', 'high', 'critical'])
  severity!: string;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @MaxLength(255)
  title!: string;

  @ApiProperty({ maxLength: 5000 })
  @IsString()
  @MaxLength(5000)
  description!: string;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @MaxLength(255)
  location!: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'When the incident occurred (defaults to now)',
  })
  @IsOptional()
  @IsISO8601()
  occurred_at?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  action_taken?: string;
}

/** List filter for incidents (offset-paginated). */
export class IncidentQueryDto extends SecurityOffsetQueryDto {}
