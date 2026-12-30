import { ApiProperty } from '@nestjs/swagger';
import { IsDefined, IsInt, IsUUID, Matches, Max, Min } from 'class-validator';

const CIVIL_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export class DomainPersistenceTenantConfigKeyParamsDto {
  @ApiProperty({ maxLength: 100 })
  @Matches(/^[a-z][a-z0-9_.]{1,99}$/)
  key!: string;
}

/**
 * PutTenantConfigDto (feature 14 API Requirements) plus the leaf school the
 * override belongs to (ADR-006). The value is a versioned JSON extension that
 * only the registered validator for its key may accept.
 */
export class DomainPersistencePutTenantConfigDto {
  @ApiProperty({ description: 'Override value, validated by the key registry' })
  @IsDefined()
  value!: unknown;

  @ApiProperty({
    maximum: 2147483647,
    description: 'Version the caller read (0 when none exists)',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school (organization) of the override',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class DomainPersistenceTenantConfigVersionView {
  @ApiProperty()
  key!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty()
  schema_version!: number;

  @ApiProperty({ format: 'date' })
  effective_from!: string;

  @ApiProperty({ description: 'Validated override value' })
  value!: unknown;
}

/** FR-012: which school calendar version was effective on a civil day. */
export class DomainPersistenceSchoolCalendarQueryDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school (organization)' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    format: 'date',
    example: '2026-03-10',
    description: 'School civil date (YYYY-MM-DD), never a client-local instant',
  })
  @Matches(CIVIL_DATE)
  on!: string;
}

export class DomainPersistenceSchoolCalendarVersionView {
  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ format: 'date' })
  on!: string;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Null when no version had started by this day',
  })
  version!: number | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  effective_from!: string | null;
}
