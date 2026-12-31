import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CohortProfilesCellDto } from './cohort-profiles-cells.dto';

export class ProfileCellDraftView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) profile_key!: string;
  @ApiProperty({ type: Number }) base_version!: number;
  @ApiProperty({ type: [CohortProfilesCellDto] })
  cells!: CohortProfilesCellDto[];
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: String, format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

export class ProfileCellPublicationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) draft_id!: string;
  @ApiProperty({ type: String }) profile_key!: string;
  @ApiProperty({ type: Number }) profile_version!: number;
  @ApiPropertyOptional({ type: Number, nullable: true })
  supersedes_version!: number | null;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: string;
  @ApiProperty({ type: String, format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) approved_by!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

export class ProfileCellDraftPageView {
  @ApiProperty({ type: [ProfileCellDraftView] })
  items!: ProfileCellDraftView[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

export class ProfileCellPublicationPageView {
  @ApiProperty({ type: [ProfileCellPublicationView] })
  items!: ProfileCellPublicationView[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
