import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

/** POST /tvet/attachments/:id/approve body (feature-92 FR-003/FR-004). */
export class ApproveAttachmentDto {
  @ApiProperty({
    description:
      'Client intent identity; a retry with the same value replays the original decision',
    maxLength: 128,
    example: 'intent-placement-approve-01',
  })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    description:
      'Placement version the approver read; stale values are refused',
    minimum: 1,
    example: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({
    description: 'Reason recorded with the approval decision',
    maxLength: 1000,
  })
  @IsString()
  @Length(1, 1000)
  reason!: string;

  @ApiProperty({
    required: false,
    description:
      'Site/plan evidence versions the approver reviewed (keys site.<class> / plan.<class>); any difference from the current versions is refused with PLACEMENT.EVIDENCE.STALE',
    example: { 'site.insurance': 1, 'plan.insurance': 1 },
  })
  @IsOptional()
  @IsObject()
  evidence_versions?: Record<string, number>;
}
