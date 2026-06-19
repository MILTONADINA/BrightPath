import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

/**
 * Query DTO for the data-health endpoint.
 *
 * The portal passes a `tenantId` query param for telemetry, but the backend
 * NEVER trusts it for scoping — the authoritative tenant is resolved from the
 * JWT. The param is accepted and validated only so requests are not rejected.
 */
export class DataHealthQueryDto {
  @ApiPropertyOptional({
    description:
      'Tenant id supplied by the client (ignored for scoping; tenant is resolved from the JWT)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}

/**
 * Body DTO for PATCH /calendar/settings.
 *
 * Days are 0-6 (Sunday=0). The three fields are stored as overrides in the
 * tenant's settings JSON. Tenant scoping comes from the JWT, never the body.
 */
export class UpdateCalendarSettingsDto {
  @ApiProperty({
    description: 'Weekend day indices (0=Sunday … 6=Saturday)',
    type: [Number],
    example: [0, 6],
  })
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  weekend_days!: number[];

  @ApiProperty({
    description: 'First day of the work week (0=Sunday … 6=Saturday)',
    minimum: 0,
    maximum: 6,
    example: 1,
  })
  @IsInt()
  @Min(0)
  @Max(6)
  work_week_start!: number;

  @ApiProperty({
    description: 'Month the academic year starts (1=January … 12=December)',
    minimum: 1,
    maximum: 12,
    example: 1,
  })
  @IsInt()
  @Min(1)
  @Max(12)
  academic_year_start_month!: number;
}
