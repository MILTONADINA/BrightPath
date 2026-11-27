import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Audience references an author may name. The server resolves each to the
 * author's derived school; a caller-supplied parent list, uploaded recipient
 * role, recipient count or priority flag is NOT a field here, and the global
 * ValidationPipe (whitelist + forbidNonWhitelisted) rejects any of them with
 * 400, so none can expand the audience or claim emergency privilege.
 */
export const DURABLE_PROCESS_AUDIENCE_REFS = [
  'all',
  'students',
  'parents',
  'teachers',
  'staff',
  'class',
] as const;
export type DurableProcessAudienceRef =
  (typeof DURABLE_PROCESS_AUDIENCE_REFS)[number];

export const ANNOUNCEMENT_VERSION_KINDS = [
  'PUBLISH',
  'CORRECTION',
  'WITHDRAWAL',
  'REPUBLISH',
] as const;
export type AnnouncementVersionKind =
  (typeof ANNOUNCEMENT_VERSION_KINDS)[number];

export class DurableProcessPublishAnnouncementDto {
  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title!: string;

  @ApiProperty({ maxLength: 20000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20000)
  content!: string;

  @ApiProperty({ enum: DURABLE_PROCESS_AUDIENCE_REFS })
  @IsIn(DURABLE_PROCESS_AUDIENCE_REFS as unknown as string[])
  audience_ref!: DurableProcessAudienceRef;

  @ApiPropertyOptional({
    format: 'uuid',
    description: "Required when audience_ref is 'class'",
  })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  effective_at!: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  expires_at?: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class DurableProcessCorrectAnnouncementDto {
  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title?: string;

  @ApiProperty({ maxLength: 20000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20000)
  content!: string;

  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** Withdraw or republish: no content change, only the lifecycle moves. */
export class DurableProcessAnnouncementLifecycleDto {
  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class DurableProcessAnnouncementHistoryQueryDto {
  @ApiPropertyOptional({
    maximum: 2147483647,
    minimum: 1,
    description: 'Return versions below this number',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  before_version?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class DurableProcessAudienceMaterializationDto {
  @ApiPropertyOptional({
    nullable: true,
    type: Number,
    description:
      'Server estimate; null when not yet estimated. Never a caller count.',
  })
  estimated!: number | null;

  @ApiProperty({
    description: 'Recipients with a committed recipient/channel operation',
  })
  committed!: number;

  @ApiProperty({
    description: 'Recipients excluded by policy at materialization',
  })
  excluded!: number;

  @ApiProperty({ enum: ['NOT_MATERIALIZED', 'PARTIAL', 'COMPLETE'] })
  status!: string;
}

export class DurableProcessAnnouncementVersionDto {
  @ApiProperty({ format: 'uuid' })
  announcement_id!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty({ enum: ANNOUNCEMENT_VERSION_KINDS })
  kind!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  content!: string;

  @ApiProperty({ enum: DURABLE_PROCESS_AUDIENCE_REFS })
  audience_ref!: string;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'uuid' })
  class_id!: string | null;

  @ApiProperty({ format: 'date-time' })
  effective_at!: string;

  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  expires_at!: string | null;

  @ApiProperty({ format: 'uuid' })
  author_id!: string;

  @ApiProperty({ type: DurableProcessAudienceMaterializationDto })
  audience!: DurableProcessAudienceMaterializationDto;

  @ApiProperty({ description: 'True when the intent was already committed' })
  replayed!: boolean;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

export class DurableProcessAnnouncementHistoryDto {
  @ApiProperty({ type: [DurableProcessAnnouncementVersionDto] })
  data!: DurableProcessAnnouncementVersionDto[];

  @ApiPropertyOptional({ nullable: true, type: Number })
  next_before_version!: number | null;
}
