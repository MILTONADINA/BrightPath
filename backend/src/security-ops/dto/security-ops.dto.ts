import {
  IsUUID,
  IsString,
  IsOptional,
  IsIn,
  IsISO8601,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * Log a patrol round. The officer (officer_id) and tenant are always derived
 * from the JWT, never trusted from the body. `id` is optional so an offline
 * client can supply a stable UUID and replay idempotently.
 */
export class CreateSecurityRoundDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Client-supplied id (offline idempotency)',
  })
  @IsOptional()
  @IsUUID()
  id?: string;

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

/** List filter for patrol rounds (paginated). */
export class RoundQueryDto extends PaginationQueryDto {}

/**
 * Report a security incident. The reporter (reported_by) and tenant are always
 * derived from the JWT, never trusted from the body. `id` is optional so an
 * offline client can supply a stable UUID and replay idempotently.
 */
export class CreateIncidentDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Client-supplied id (offline idempotency)',
  })
  @IsOptional()
  @IsUUID()
  id?: string;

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

/** List filter for incidents (paginated). */
export class IncidentQueryDto extends PaginationQueryDto {}
