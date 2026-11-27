import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Response shapes for BPB-ALUMNI-JOBS-COMMUNITY (jobs, communications, community). */

export class AlumniJcNewsletterStateDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ description: 'DRAFT or APPROVED' })
  status!: string;

  @ApiProperty()
  version!: number;
}

export class AlumniJcNewsletterApprovalDto extends AlumniJcNewsletterStateDto {
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Dispatches queued by this approval; null on a replay',
  })
  queued!: number | null;
}

export class AlumniJcPurposeConsentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  purpose!: string;

  @ApiProperty()
  channel!: string;

  @ApiProperty()
  max_per_period!: number;

  @ApiProperty()
  period!: string;

  @ApiProperty({ format: 'uuid' })
  receipt_id!: string;

  @ApiProperty({ format: 'date-time' })
  granted_at!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  withdrawn_at!: string | null;
}

export class AlumniJcConsentChangeDto {
  @ApiProperty({ type: AlumniJcPurposeConsentDto })
  consent!: AlumniJcPurposeConsentDto;

  @ApiProperty({
    description: 'Queued dispatches the send-time re-check will drop',
  })
  queued_affected!: number;

  @ApiProperty()
  replayed!: boolean;
}

export class AlumniJcCommunityLinkDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  provider_label!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  url!: string;

  @ApiProperty({ format: 'uuid' })
  owner_principal_id!: string;

  @ApiProperty()
  privacy_notice_ref!: string;

  @ApiProperty()
  moderation_notice_ref!: string;

  @ApiProperty()
  exit_path!: string;

  @ApiProperty({ description: 'PUBLISHED, HIDDEN or WITHDRAWN' })
  state!: string;

  @ApiProperty()
  disclaimer!: string;
}

export class AlumniJcCommunityLinkPageDto {
  @ApiProperty({ type: [AlumniJcCommunityLinkDto] })
  items!: AlumniJcCommunityLinkDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class AlumniJcCommunityLinkReportReceiptDto {
  @ApiProperty({ format: 'uuid' })
  report_id!: string;

  @ApiProperty({ format: 'uuid' })
  link_id!: string;

  @ApiProperty()
  exit_path!: string;
}

export class AlumniJcCommunityLinkWithdrawnDto {
  @ApiProperty({ format: 'uuid' })
  link_id!: string;

  @ApiProperty()
  state!: string;

  @ApiProperty()
  exit_path!: string;
}

export class AlumniJcCommunitySpaceDto {
  @ApiProperty({ enum: ['news', 'forum', 'gallery'] })
  space!: 'news' | 'forum' | 'gallery';

  @ApiProperty({ type: Boolean, enum: [true] })
  available!: boolean;

  @ApiProperty()
  moderated_service_ref!: string;
}

export class AlumniJcStaffPostingDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  company!: string;

  @ApiProperty()
  moderation_state!: string;

  @ApiProperty()
  destination_result!: string;

  @ApiProperty({ format: 'date-time' })
  expires_at!: string;

  @ApiProperty()
  version!: number;
}

export class AlumniJcModerationResultDto {
  @ApiProperty({ format: 'uuid' })
  posting_id!: string;

  @ApiProperty()
  decision!: string;

  @ApiProperty()
  version!: number;
}

export class AlumniJcViewerPostingDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  company!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ format: 'date-time' })
  expires_at!: string;

  @ApiProperty()
  disclaimer!: string;

  @ApiProperty()
  abuse_report_route!: string;
}

export class AlumniJcViewerPostingPageDto {
  @ApiProperty({ type: [AlumniJcViewerPostingDto] })
  items!: AlumniJcViewerPostingDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class AlumniJcHandoffNoticeTextDto {
  @ApiProperty()
  version!: string;

  @ApiProperty()
  text!: string;

  @ApiProperty()
  external_identity_boundary!: string;

  @ApiProperty()
  data_boundary!: string;

  @ApiProperty()
  employer_access_boundary!: string;
}

export class AlumniJcHandoffNoticeDto {
  @ApiProperty({ format: 'uuid' })
  posting_id!: string;

  @ApiProperty()
  company!: string;

  @ApiProperty()
  destination_host!: string;

  @ApiProperty({ type: AlumniJcHandoffNoticeTextDto })
  notice!: AlumniJcHandoffNoticeTextDto;

  @ApiProperty({ type: Boolean, enum: [false] })
  collects_cv!: boolean;

  @ApiProperty({ type: Boolean, enum: [false] })
  tracks_application!: boolean;
}

export class AlumniJcHandoffDto {
  @ApiProperty({ format: 'uuid' })
  handoff_id!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Single-use token; null on a replay (the raw token is never stored)',
  })
  token!: string | null;

  @ApiProperty({ format: 'date-time' })
  expires_at!: string;

  @ApiProperty()
  notice_version!: string;

  @ApiPropertyOptional({ description: 'Absent on a replay' })
  destination_url?: string;

  @ApiProperty()
  replayed!: boolean;
}

export class AlumniJcPostingReportReceiptDto {
  @ApiProperty({ format: 'uuid' })
  report_id!: string;

  @ApiProperty({ format: 'uuid' })
  posting_id!: string;
}
