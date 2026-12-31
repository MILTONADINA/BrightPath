import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class CohortMembershipDraftView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String }) cohort_key!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: Number }) base_version!: number;
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: String, format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

export class CohortMembershipVersionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) draft_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String }) cohort_key!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: Number }) version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: string;
  @ApiProperty({ type: String }) receipt_ref!: string;
  @ApiProperty({ type: String, format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) approved_by!: string;
  @ApiProperty({ type: String }) request_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

export class CohortMembershipDraftPageView {
  @ApiProperty({ type: [CohortMembershipDraftView] })
  items!: CohortMembershipDraftView[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

export class CohortMembershipVersionPageView {
  @ApiProperty({ type: [CohortMembershipVersionView] })
  items!: CohortMembershipVersionView[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

export class CohortMembershipSignedChangeView {
  @ApiProperty({ format: 'uuid' }) effect_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) committed_at!: Date;
  @ApiProperty({ type: [String] }) signer_roles!: string[];
}

export class CohortMembershipSignedChangeListView {
  @ApiProperty({ type: [CohortMembershipSignedChangeView] })
  @Type(() => CohortMembershipSignedChangeView)
  items!: CohortMembershipSignedChangeView[];
}
