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
  Min,
} from 'class-validator';

/**
 * BP-SCHOOL-MOVE-001 (feature 36 FR-015): reparent one leaf school to another
 * group root of the SAME tenant. The tenant is server-derived; the body names
 * only the destination parent. Unknown fields (tenant, identity, archive) are
 * rejected by the global whitelist pipe.
 */
export class TenancyLifecycleMoveSchoolDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Destination group root organization id (same tenant)',
  })
  @IsUUID()
  destination_parent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'The parent the caller observed (compare-and-set); a concurrent move makes this stale and is refused',
  })
  @IsUUID()
  expected_parent_id!: string;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @Length(3, 500)
  reason!: string;

  @ApiProperty({ description: 'Stable client intent id (1-128 chars)' })
  @Matches(/^[A-Za-z0-9._:-]{1,128}$/)
  intent_id!: string;
}

/** One append-only move fact (response). */
export class TenancyLifecycleSchoolMoveResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid', description: 'Leaf organization moved' })
  organization_id!: string;
  @ApiProperty({ format: 'uuid' }) from_parent_id!: string;
  @ApiProperty({ format: 'uuid' }) to_parent_id!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() intent_id!: string;
  @ApiProperty({ format: 'uuid' }) actor_id!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: Date;
}

/** Keyset page over the caller's own tenant topology (bounded, <= 100). */
export class TenancyLifecycleSchoolTopologyQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Return nodes after this id',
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

export class TenancyLifecycleTopologyNodeDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ description: "Organization type ('group' for a group root)" })
  type!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  parent_organization_id!: string | null;
}

export class TenancyLifecycleSchoolTopologyPageDto {
  @ApiProperty({ type: [TenancyLifecycleTopologyNodeDto] })
  items!: TenancyLifecycleTopologyNodeDto[];

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
