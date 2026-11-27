import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { LocalePolicyIntentDto } from './locale-policy-common.dto';

export const RIGHT_KINDS = [
  'access',
  'correction',
  'restriction',
  'erasure',
] as const;
export const REQUESTER_KINDS = [
  'subject',
  'guardian',
  'agent',
  'school_privacy_contact',
] as const;
export const INTAKE_CHANNELS = ['portal', 'school_assisted'] as const;

/** POST /privacy/rights-cases (US-24.3, FR-015). Identity-opaque intake. */
export class LocalePolicyOpenRightsCaseDto extends LocalePolicyIntentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The school addressed as controller',
  })
  @IsUUID('4')
  organization_id!: string;

  @ApiProperty({ enum: RIGHT_KINDS })
  @IsIn(RIGHT_KINDS)
  right_kind!: (typeof RIGHT_KINDS)[number];

  @ApiProperty({ enum: REQUESTER_KINDS })
  @IsIn(REQUESTER_KINDS)
  requester_kind!: (typeof REQUESTER_KINDS)[number];

  @ApiProperty({
    minLength: 1,
    maxLength: 100,
    description: 'The school identifier of the data subject',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  subject_identifier!: string;

  @ApiProperty({ enum: INTAKE_CHANNELS })
  @IsIn(INTAKE_CHANNELS)
  channel!: (typeof INTAKE_CHANNELS)[number];

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Opaque reference to authority evidence held by the school',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  authority_evidence_ref?: string;
}

/** The single neutral receipt: byte-identical for every intake outcome (SC-003). */
export class LocalePolicyRightsReceiptDto {
  @ApiProperty({ enum: ['received'] }) status!: 'received';
  @ApiProperty() message!: string;
}

export const NEUTRAL_RIGHTS_RECEIPT: LocalePolicyRightsReceiptDto =
  Object.freeze({
    status: 'received',
    message:
      'Your request has been received. The school will contact you through a verified channel.',
  }) as LocalePolicyRightsReceiptDto;

/** POST /privacy/rights-cases/:id/erasure-plan (approve) and .../execute. */
export class LocalePolicyErasureActionDto extends LocalePolicyIntentDto {}

export class LocalePolicyErasureWorkItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({
    enum: [
      'primary',
      'search',
      'cache',
      'device',
      'provider',
      'backup',
      'tombstone',
    ],
  })
  copy_kind!: string;
  @ApiProperty() copy_ref!: string;
  @ApiProperty({
    enum: ['pending', 'completed', 'failed', 'lawfully_excepted'],
  })
  state!: string;
  @ApiPropertyOptional({ type: String, nullable: true }) exception_ground!:
    string | null;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Reason class only, never a payload',
  })
  failure_class!: string | null;
  @ApiProperty() attempts!: number;
}

/** Case receipt for the privacy contact: copy-by-copy, no subject content. */
export class LocalePolicyRightsCaseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() right_kind!: string;
  @ApiProperty() state!: string;
  @ApiProperty({ description: 'Deadline clock origin (server time)' })
  clock_origin!: string;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Reference into the approved legal matrix',
  })
  deadline_policy_ref!: string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) matrix_version!:
    string | null;
  @ApiProperty() request_count!: number;
  @ApiProperty({ type: [LocalePolicyErasureWorkItemDto], maxItems: 100 })
  work_items!: LocalePolicyErasureWorkItemDto[];
}
