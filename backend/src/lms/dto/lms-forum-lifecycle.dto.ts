import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

/** Body for POST /lms/forums: exactly one anchor; always creates a draft. */
export class LmsForumCreateDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  title!: string;

  @ApiPropertyOptional({ maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  course_offering_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  intent_id!: string;
}

/** Body shared by every lifecycle transition (review..correct). */
export class LmsForumTransitionDto {
  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ minLength: 1, maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reason!: string;

  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  intent_id!: string;
}

export class LmsForumListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque cursor from a prior page' })
  @IsOptional()
  @IsString()
  @MaxLength(256)
  cursor?: string;
}

/** Lifecycle view of a forum. Counters and booleans are never authority. */
export class LmsForumLifecycleViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  course_offering_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) class_id!:
    string | null;
  @ApiProperty() title!: string;
  @ApiProperty({ type: String, nullable: true }) description!: string | null;
  @ApiProperty({
    enum: ['draft', 'reviewed', 'active', 'suspended', 'closed', 'superseded'],
  })
  lifecycle_state!: string;
  @ApiProperty() lifecycle_version!: number;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

/** Server-derived lifecycle affordances for the caller (never a role title). */
export class LmsForumItemCapabilitiesDto {
  @ApiProperty() can_review!: boolean;
  @ApiProperty() can_publish!: boolean;
  @ApiProperty() can_manage!: boolean;
}

export class LmsForumListItemDto extends LmsForumLifecycleViewDto {
  @ApiProperty({ type: LmsForumItemCapabilitiesDto })
  capabilities!: LmsForumItemCapabilitiesDto;
}

export class LmsForumListPageDto {
  @ApiProperty({ type: [LmsForumListItemDto] })
  items!: LmsForumListItemDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}
