import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import type { RedirectSurface } from './redirect-allowlist.helper';

const SURFACES: RedirectSurface[] = ['portal', 'marketing', 'api', 'native'];

export class RedirectPublicationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class RedirectEntryDto {
  @ApiProperty({
    maxLength: 255,
    description: 'Exact origin: scheme, host and port',
  })
  @IsString()
  @MaxLength(255)
  origin!: string;

  @ApiProperty({
    maxLength: 500,
    description: 'Exact path; it and the paths below it are admitted',
  })
  @IsString()
  @Matches(/^\//)
  @MaxLength(500)
  path_prefix!: string;
}

export class RedirectVersionDraftDto extends RedirectPublicationDto {
  @ApiProperty({ enum: SURFACES })
  @IsIn(SURFACES)
  surface!: RedirectSurface;

  @ApiProperty({
    type: [RedirectEntryDto],
    description: 'The complete list of approved origin and path entries',
  })
  @IsArray()
  @ArrayMaxSize(100)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => RedirectEntryDto)
  entries!: RedirectEntryDto[];
}

export class RedirectSurfaceQueryDto {
  @ApiProperty({ enum: SURFACES })
  @IsIn(SURFACES)
  surface!: RedirectSurface;
}

export class RedirectPageQueryDto extends RedirectSurfaceQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class RedirectDraftView {
  @ApiProperty() id!: string;
  @ApiProperty() surface!: string;
  @ApiProperty({ type: [String] }) origins!: string[];
  @ApiProperty({
    type: [String],
    description: 'path_prefixes[i] of origins[i]',
  })
  path_prefixes!: string[];
  @ApiProperty() base_version!: number;
  @ApiProperty() reason!: string;
  @ApiProperty() drafted_by!: string;
  @ApiProperty() created_at!: Date;
}

export class RedirectVersionView {
  @ApiProperty() id!: string;
  @ApiProperty() draft_id!: string;
  @ApiProperty() surface!: string;
  @ApiProperty() version!: number;
  @ApiProperty() approved_by!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() published_at!: Date;
}

class RedirectPageDto {
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class RedirectDraftPage extends RedirectPageDto {
  @ApiProperty({ type: [RedirectDraftView] }) data!: RedirectDraftView[];
}

export class RedirectVersionPage extends RedirectPageDto {
  @ApiProperty({ type: [RedirectVersionView] }) data!: RedirectVersionView[];
}

export class RedirectEntryView {
  @ApiProperty() origin!: string;
  @ApiProperty() path_prefix!: string;
}

export class RedirectInForceView {
  @ApiProperty() available!: boolean;
  @ApiProperty({ type: [RedirectEntryView], nullable: true })
  entries!: RedirectEntryView[] | null;
}
