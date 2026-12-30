import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import {
  VIDEO_APPROVAL_INPUTS,
  VIDEO_OPERATIONS,
  type VideoApprovalInput,
  type VideoOperation,
} from '../../common/graph-lms-video-provider-policy-helper';

/** GET /integrations/video/profile query (FR-001). */
export class LmsVideoProviderProfileQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Leaf school (ADR-006). Required only when the caller holds roles in more than one school; never widens scope.',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

/** One operation's approval status. Evidence references are never returned. */
export class LmsVideoProviderOperationStatusDto {
  @ApiProperty({ enum: VIDEO_OPERATIONS })
  operation!: VideoOperation;

  @ApiProperty({
    description:
      'True only when the signed release profile lists the operation and every input is present.',
  })
  enabled!: boolean;

  @ApiProperty({
    description: 'False when no evidence row exists (every input missing).',
  })
  evidence_recorded!: boolean;

  @ApiProperty({
    description:
      'Whether the admitted signed release profile lists this operation.',
  })
  release_profile_listed!: boolean;

  @ApiProperty()
  kill_switch_tripped!: boolean;

  @ApiProperty({
    enum: VIDEO_APPROVAL_INPUTS,
    isArray: true,
    description: 'Every missing approval input, in stable vocabulary order.',
  })
  missing!: VideoApprovalInput[];

  @ApiProperty({ enum: VIDEO_APPROVAL_INPUTS, isArray: true })
  present!: VideoApprovalInput[];
}

/** GET /integrations/video/profile response: always one entry per operation. */
export class LmsVideoProviderProfileResponseDto {
  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({
    type: [LmsVideoProviderOperationStatusDto],
    minItems: 3,
    maxItems: 3,
  })
  operations!: LmsVideoProviderOperationStatusDto[];
}

/** Error envelope shape used by DomainException. */
export class LmsVideoProviderErrorDto {
  @ApiProperty({ example: 'LMS.VIDEO.CAPABILITY_NOT_GRANTED' })
  code!: string;

  @ApiProperty()
  message!: string;

  @ApiProperty({ type: Object, nullable: true })
  details!: Record<string, unknown> | null;
}
