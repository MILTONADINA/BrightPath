import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/**
 * Feature 77 FR-035 to FR-037: the keyset-paged lists the ethics approval and
 * data grant screens pick from.
 */
export const SCREEN_PAGE_DEFAULT = 25;
export const SCREEN_PAGE_MAX = 100;

export class ResearchScreenPageQueryDto {
  @ApiProperty({ format: 'uuid', description: 'The school acted in' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: SCREEN_PAGE_MAX,
    default: SCREEN_PAGE_DEFAULT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'next_cursor of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class ResearchEthicsRequestQueryDto extends ResearchScreenPageQueryDto {
  @ApiPropertyOptional({ enum: ['waiting', 'recorded'], default: 'waiting' })
  @IsOptional()
  @IsIn(['waiting', 'recorded'])
  view?: 'waiting' | 'recorded';
}

export class ResearchProjectRowView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) title!: string;
  @ApiProperty({ type: String, nullable: true }) stage!: string | null;
  @ApiProperty({ type: String, nullable: true })
  supervisor_name!: string | null;
}

export class ResearchGrantRowView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) holder_user_id!: string;
  @ApiProperty({ type: String, nullable: true }) holder_name!: string | null;
  @ApiProperty({ type: String }) purpose!: string;
  @ApiProperty({ type: Boolean }) active!: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  valid_to!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  revoked_at!: string | null;
}

export class ResearchRecipientRowView {
  @ApiProperty({ type: String, format: 'uuid' }) user_id!: string;
  @ApiProperty({ type: String, nullable: true }) name!: string | null;
}

class ResearchScreenPageView {
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class ResearchProjectPageView extends ResearchScreenPageView {
  @ApiProperty({ type: [ResearchProjectRowView], maxItems: SCREEN_PAGE_MAX })
  items!: ResearchProjectRowView[];
}

export class ResearchGrantPageView extends ResearchScreenPageView {
  @ApiProperty({ type: [ResearchGrantRowView], maxItems: SCREEN_PAGE_MAX })
  items!: ResearchGrantRowView[];
}

export class ResearchRecipientPageView extends ResearchScreenPageView {
  @ApiProperty({ type: [ResearchRecipientRowView], maxItems: SCREEN_PAGE_MAX })
  items!: ResearchRecipientRowView[];
}
