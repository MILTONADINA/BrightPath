import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * BP-STAFF-SCHOOL-TRANSFER-001 (feature 36 FR-017): move one staff member's
 * current assignment from a source leaf school to a sibling leaf school of the
 * same tenant. The tenant is server-derived. There is no free-form school_id
 * or role field: the transfer can never broaden what the staff member reaches.
 */
export class TenancyLifecycleStaffTransferDto {
  @ApiProperty({
    format: 'uuid',
    description: 'staff.id of the person transferred',
  })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'Source leaf school the caller observed the assignment in (compare-and-set)',
  })
  @IsUUID()
  source_organization_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Destination sibling leaf school',
  })
  @IsUUID()
  destination_organization_id!: string;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  reason!: string;

  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(/^[A-Za-z0-9._:-]{1,128}$/)
  intent_id!: string;
}

/** One attributable transfer transition (response). */
export class TenancyLifecycleStaffTransferResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) staff_id!: string;
  @ApiProperty({ format: 'uuid' }) from_organization_id!: string;
  @ApiProperty({ format: 'uuid' }) to_organization_id!: string;
  @ApiProperty({
    format: 'date-time',
    description: 'Server commit time of the handover',
  })
  effective_at!: Date;
  @ApiProperty() reason!: string;
  @ApiProperty() intent_id!: string;
  @ApiProperty({ format: 'uuid' }) actor_id!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: Date;
}

/** FR-017a: the people of one source school to choose from (bounded). */
export class TenancyLifecycleTransferCandidatesQueryDto {
  @ApiProperty({ format: 'uuid', description: 'Source leaf school' })
  @IsUUID()
  organizationId!: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Return people after this staff id',
  })
  @IsOptional()
  @IsUUID()
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class TenancyLifecycleTransferCandidateNameDto {
  @ApiProperty({ type: String, nullable: true })
  full_name!: string | null;
}

export class TenancyLifecycleTransferCandidateDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, nullable: true }) staff_number!: string | null;
  @ApiProperty({
    type: TenancyLifecycleTransferCandidateNameDto,
    nullable: true,
  })
  profiles!: TenancyLifecycleTransferCandidateNameDto | null;
}

export class TenancyLifecycleTransferCandidatesPageDto {
  @ApiProperty({
    type: [TenancyLifecycleTransferCandidateDto],
    maxItems: 100,
  })
  items!: TenancyLifecycleTransferCandidateDto[];

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
