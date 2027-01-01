import { CreateSchoolDto } from '../../owner/dto/create-school.dto';
import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';
import {
  INSTITUTION_LEVELS,
  type InstitutionLevel,
} from '../../common/institution-levels';

/**
 * Institution levels accepted for a new leaf (the same vocabulary the signup
 * initializer writes into `organizations.type` for a school leaf).
 */
export const TENANCY_LIFECYCLE_SCHOOL_TYPES = [
  'pre_primary',
  'primary',
  'secondary',
  'tertiary',
  'k12',
] as const;
export type TenancyLifecycleSchoolType =
  (typeof TENANCY_LIFECYCLE_SCHOOL_TYPES)[number];

/**
 * BP-SCHOOL-CREATE-001 (feature 36 FR-014): create one leaf organization and
 * exactly one school profile under a group root of the caller's own tenant.
 * The tenant is server-derived; unknown fields (tenant, identity, archive) are
 * rejected by the global whitelist pipe.
 */
export class TenancyLifecycleCreateSchoolDto extends PickType(CreateSchoolDto, [
  'address',
  'phone',
  'email',
  'city',
  'country',
] as const) {
  @ApiProperty({
    format: 'uuid',
    description: 'Group root organization id (same tenant)',
  })
  @IsUUID()
  group_root_id!: string;

  @ApiProperty({ minLength: 1, maxLength: 255 })
  @IsString()
  @Length(1, 255)
  display_name!: string;

  @ApiProperty({ enum: TENANCY_LIFECYCLE_SCHOOL_TYPES })
  @IsIn(TENANCY_LIFECYCLE_SCHOOL_TYPES)
  school_type!: TenancyLifecycleSchoolType;

  @ApiPropertyOptional({
    enum: INSTITUTION_LEVELS,
    description:
      'Institution level of the new leaf (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed; it is never derived from school_type.',
  })
  @IsOptional()
  @IsIn(INSTITUTION_LEVELS)
  institution_level?: InstitutionLevel;

  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(/^[A-Za-z0-9._:-]{1,128}$/)
  intent_id!: string;
}

/**
 * The one durable creation (response). `id` is the server effect id; a replay
 * of the same intent returns the same creation and the same pair.
 */
export class TenancyLifecycleSchoolCreateResponseDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Server effect id of the creation',
  })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  group_root_id!: string;

  @ApiProperty({ format: 'uuid', description: 'New leaf organization id' })
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'The paired school profile id' })
  school_id!: string;

  @ApiProperty()
  display_name!: string;

  @ApiProperty({ enum: TENANCY_LIFECYCLE_SCHOOL_TYPES })
  school_type!: string;

  @ApiProperty()
  intent_id!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: Date;
}
