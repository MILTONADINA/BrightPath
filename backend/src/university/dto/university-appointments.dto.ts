import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

/**
 * features/feature-62 FR-018 DTOs. There is deliberately no grant, role,
 * capability or permission field: an appointment is an office fact. Unknown
 * properties (tenant_id, grants, roles) are rejected by the global pipe.
 */

export const ACADEMIC_OFFICE_CODES = [
  'DEAN',
  'ASSOCIATE_DEAN',
  'DEPARTMENT_CHAIR',
  'DEPUTY_DEPARTMENT_CHAIR',
] as const;

export const ACADEMIC_UNIT_KINDS = ['faculty', 'department'] as const;

export class InstitutionModelAppointmentRecordDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school (ADR-006).' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency).',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ACADEMIC_OFFICE_CODES })
  @IsIn(ACADEMIC_OFFICE_CODES)
  office_code!: (typeof ACADEMIC_OFFICE_CODES)[number];

  @ApiProperty({ enum: ACADEMIC_UNIT_KINDS })
  @IsIn(ACADEMIC_UNIT_KINDS)
  unit_kind!: (typeof ACADEMIC_UNIT_KINDS)[number];

  @ApiProperty({
    format: 'uuid',
    description: 'Exact current published faculty or department version.',
  })
  @IsUUID()
  unit_version_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_from!: string;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_to?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'The current appointment this one replaces. A stale or concurrently replaced base answers 409.',
  })
  @IsOptional()
  @IsUUID()
  supersedes_appointment_id?: string | null;
}

export class InstitutionModelAppointmentEndDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency).',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 300 })
  @IsString()
  @Length(1, 300)
  end_reason!: string;
}

export class InstitutionModelAppointmentListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  unit_stable_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  staff_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor (last id).',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class InstitutionModelAppointmentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid', description: 'Office-seat chain identity.' })
  stable_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  supersedes_id!: string | null;
  @ApiProperty({ enum: ACADEMIC_OFFICE_CODES }) office_code!: string;
  @ApiProperty({ enum: ACADEMIC_UNIT_KINDS }) unit_kind!: string;
  @ApiProperty({ format: 'uuid' }) unit_stable_id!: string;
  @ApiProperty({ format: 'uuid' }) unit_version_id!: string;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty() policy_ref!: string;
  @ApiProperty({ format: 'date-time' }) effective_from!: string;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  effective_to!: string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  ended_at!: string | null;
  @ApiProperty({ nullable: true, type: String }) end_reason!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({
    enum: ['none'],
    description:
      'An appointment creates or changes no grant. Access needs the separate grant operations.',
  })
  authority_effect!: 'none';
}

export class InstitutionModelAppointmentPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ nullable: true, type: String }) nextCursor!: string | null;
}

export class InstitutionModelAppointmentPageDto {
  @ApiProperty({ type: [InstitutionModelAppointmentDto] })
  data!: InstitutionModelAppointmentDto[];
  @ApiProperty({ type: InstitutionModelAppointmentPageMetaDto })
  meta!: InstitutionModelAppointmentPageMetaDto;
}
