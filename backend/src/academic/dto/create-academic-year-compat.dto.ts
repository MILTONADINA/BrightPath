import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsDateString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Lenient academic-year creation body used by the setup wizard's legacy
 * POST /academic-years call. Accepts (and ignores) the wizard's `school_id`
 * and `tenant_id`; tenant comes from the JWT and `status` defaults to 'active'.
 */
export class CreateAcademicYearCompatDto {
  @ApiProperty({ description: 'Academic year name', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({ description: 'Start date (ISO 8601)' })
  @IsDateString()
  start_date!: string;

  @ApiProperty({ description: 'End date (ISO 8601)' })
  @IsDateString()
  end_date!: string;

  @ApiPropertyOptional({ description: 'Whether this is the current year' })
  @IsOptional()
  @IsBoolean()
  is_current?: boolean;

  @ApiPropertyOptional({ description: 'Status', default: 'active' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({
    description: 'School id (accepted for compatibility, not persisted)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  school_id?: string;

  @ApiPropertyOptional({
    description: 'Tenant id (ignored — derived from JWT)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;
}
