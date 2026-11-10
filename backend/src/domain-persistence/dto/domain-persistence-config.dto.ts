import { ApiProperty } from '@nestjs/swagger';
import { IsDefined, IsInt, IsUUID, Matches, Min } from 'class-validator';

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

  @ApiProperty({ description: 'Version the caller read (0 when none exists)' })
  @IsInt()
  @Min(0)
  base_version!: number;

  @ApiProperty({ format: 'uuid', description: 'Leaf school (organization) of the override' })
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
