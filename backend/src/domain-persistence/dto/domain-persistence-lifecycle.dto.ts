import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsString, IsUUID, Length, Matches } from 'class-validator';
import { TENANT_LIFECYCLE_STATES } from '../../common/graph-domain-persistence-policy-helper';

export class DomainPersistenceArchiveTenantDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(1, 500)
  reason!: string;

  @ApiProperty({ description: 'ISO 8601 instant with an explicit offset' })
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/)
  effective_at!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class DomainPersistenceRestoreTenantDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(1, 500)
  reason!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class DomainPersistenceTenantLifecycleView {
  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty()
  version!: number;

  @ApiPropertyOptional({
    type: String,
    enum: TENANT_LIFECYCLE_STATES,
    nullable: true,
  })
  from_state!: string | null;

  @ApiProperty({ enum: TENANT_LIFECYCLE_STATES })
  to_state!: string;

  @ApiProperty({ format: 'date-time' })
  effective_at!: string;

  @ApiProperty({ format: 'date-time' })
  recorded_at!: string;
}
