import {
  IsUUID,
  IsString,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsIn,
  IsISO8601,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Field-whitelisted sync-push payload for `clinic_visits`. tenant_id and
 * attended_by are ALWAYS derived server-side (never trusted from the client) —
 * the mass-assignment guard. Validated with forbidNonWhitelisted in
 * SyncUpsertService.
 */
export class SyncPushClinicVisitDto {
  @ApiProperty({ format: 'uuid', description: 'Client-generated visit UUID' })
  @IsUUID()
  id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(2000)
  complaint!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  diagnosis?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  treatment?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  prescription?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(25)
  @Max(45)
  temperature?: number;

  @ApiPropertyOptional({ maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  blood_pressure?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(500)
  weight?: number;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  referred_to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  return_to_class?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({
    enum: ['observation', 'treated', 'referred', 'sent_home'],
  })
  @IsOptional()
  @IsIn(['observation', 'treated', 'referred', 'sent_home'])
  status?: string;

  @ApiPropertyOptional({
    description: "Client's last-known server updated_at (ISO8601)",
  })
  @IsOptional()
  @IsISO8601()
  _base_updated_at?: string;
}
