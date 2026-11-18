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

/**
 * Query and response shapes for GET /activities/events, /activities/participations
 * and /activities/results (feature 03, API Requirements; LIVE_KEYSET cursor,
 * default 25, at most 100 per page). Response rows are allowlisted: no learner
 * name, no consent or custody reference or free text (FR-010), and no rank,
 * merit or conduct field (FR-004).
 */
class ActivityListPageQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: 100,
    default: 25,
    description: 'Page size; at most 100 (feature 79 FR-014)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    maxLength: 512,
    description: 'Opaque next_cursor from the previous page of the same list',
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  @Matches(/^[A-Za-z0-9_-]+$/)
  cursor?: string;
}

export class ActivityEventListQueryDto extends ActivityListPageQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  activity_id?: string;
}

export class ActivityParticipationListQueryDto extends ActivityListPageQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  activity_id?: string;
}

export class ActivityResultListQueryDto extends ActivityListPageQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  participation_id?: string;
}

export class ActivityEventListItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) activity_id!: string;
  @ApiProperty({ enum: ['scheduled', 'cancelled'] }) status!: string;
  @ApiProperty({ minimum: 1 }) current_version!: number;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  starts_at!: Date | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  ends_at!: Date | null;
  @ApiProperty({ type: String, nullable: true }) location!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class ActivityParticipationListItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) activity_id!: string;
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty() period_id!: string;
  @ApiProperty({ enum: ['enrolled', 'withdrawn'] }) status!: string;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: Date | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class ActivityResultListItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) participation_id!: string;
  @ApiProperty({ minimum: 1, description: 'Current (highest) version' })
  version!: number;
  @ApiProperty() value!: string;
  @ApiProperty() source_ref!: string;
  @ApiProperty({
    description: 'true only when a PUBLISHED recognition exists (FR-005)',
  })
  published!: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

class ActivityListPageMetaDto {
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class ActivityEventListPageDto extends ActivityListPageMetaDto {
  @ApiProperty({ type: [ActivityEventListItemDto] })
  data!: ActivityEventListItemDto[];
}

export class ActivityParticipationListPageDto extends ActivityListPageMetaDto {
  @ApiProperty({ type: [ActivityParticipationListItemDto] })
  data!: ActivityParticipationListItemDto[];
}

export class ActivityResultListPageDto extends ActivityListPageMetaDto {
  @ApiProperty({ type: [ActivityResultListItemDto] })
  data!: ActivityResultListItemDto[];
}
