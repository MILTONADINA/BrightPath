/** Feature 30 FR-095 to FR-097: the three lists of the named grant screen. */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  LIST_CURSOR_ID_DTO_PATTERN,
  LIST_CURSOR_MAX_LENGTH,
  LIST_CURSOR_QUERY_DESCRIPTION,
  LIST_CURSOR_RESPONSE_DESCRIPTION,
} from '../../common/bound-list-cursor.helper';
import {
  SCHOOL_CAPABILITY_GRANT_STATES,
  type SchoolCapabilityGrantState,
} from './school-capability-grants.dto';

export class CapabilityListQueryDto {
  @ApiPropertyOptional({
    maxLength: LIST_CURSOR_MAX_LENGTH,
    description: LIST_CURSOR_QUERY_DESCRIPTION,
  })
  @IsOptional()
  @IsString()
  @MaxLength(LIST_CURSOR_MAX_LENGTH)
  @Matches(LIST_CURSOR_ID_DTO_PATTERN)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class NamedCapabilityGrantsQueryDto extends CapabilityListQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Only this person' })
  @IsOptional()
  @IsUUID()
  person_id?: string;
}

export class CapabilityGranteesQueryDto extends CapabilityListQueryDto {
  @ApiPropertyOptional({ maxLength: 100, description: 'Part of the name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

export class CapabilityCatalogueItemDto {
  @ApiProperty({ type: String })
  capability!: string;

  @ApiProperty({ type: String })
  label!: string;

  @ApiProperty({ type: String })
  group!: string;

  @ApiProperty({ enum: ['NONE', 'REQUIRED'] })
  second_factor!: string;

  @ApiProperty({
    type: [String],
    description: 'Capabilities one person may not also hold',
  })
  forbidden_beside!: string[];
}

export class CapabilityCataloguePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [CapabilityCatalogueItemDto] })
  @Type(() => CapabilityCatalogueItemDto)
  items!: CapabilityCatalogueItemDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  next_cursor!: string | null;
}

export class NamedCapabilityGrantDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String })
  capability!: string;

  @ApiProperty({ format: 'uuid' })
  person_id!: string;

  @ApiProperty({ type: String, nullable: true })
  person_name!: string | null;

  @ApiProperty({ format: 'uuid' })
  granted_by!: string;

  @ApiProperty({ type: String, nullable: true })
  granted_by_name!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  effective_from!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: Date | null;

  @ApiProperty({ enum: SCHOOL_CAPABILITY_GRANT_STATES })
  state!: SchoolCapabilityGrantState;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  withdrawn_at!: Date | null;

  @ApiProperty({ type: String, nullable: true })
  withdrawal_reason!: string | null;
}

export class NamedCapabilityGrantPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [NamedCapabilityGrantDto] })
  @Type(() => NamedCapabilityGrantDto)
  items!: NamedCapabilityGrantDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  next_cursor!: string | null;
}

export class CapabilityGranteeDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  display_name!: string | null;
}

export class CapabilityGranteePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [CapabilityGranteeDto] })
  @Type(() => CapabilityGranteeDto)
  items!: CapabilityGranteeDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  next_cursor!: string | null;
}
