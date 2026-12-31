import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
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

export class RedirectVersionDraftDto extends RedirectPublicationDto {
  @ApiProperty({ enum: SURFACES })
  @IsIn(SURFACES)
  surface!: RedirectSurface;

  @ApiProperty({
    type: [String],
    description: 'The complete list of exact origins (scheme, host, port)',
  })
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(255, { each: true })
  origins!: string[];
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
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class RedirectDraftPage extends RedirectPageDto {
  @ApiProperty({ type: [RedirectDraftView] }) data!: RedirectDraftView[];
}

export class RedirectVersionPage extends RedirectPageDto {
  @ApiProperty({ type: [RedirectVersionView] }) data!: RedirectVersionView[];
}

export class RedirectInForceView {
  @ApiProperty() available!: boolean;
  @ApiProperty({ type: [String], nullable: true }) origins!: string[] | null;
}
