import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Largest evidence file a reservation may declare (the files DOCUMENT limit). */
export const ADMISSIONS_EVIDENCE_MAX_BYTES = 25 * 1024 * 1024;

/** Closed verification vocabulary (see the FR-002 open question on LB-07 values). */
export const ADMISSIONS_EVIDENCE_VERIFICATION_STATES = [
  'VERIFIED',
  'NOT_VERIFIED',
] as const;

class AdmissionsEvidenceIntentDto {
  @ApiProperty({
    maxLength: 120,
    description: 'Client-generated stable intent identifier for replay',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;
}

/**
 * Reserve one upload into private custody for one item of one open evidence
 * request. The client names no storage path and no purpose: the server derives
 * both from the request and refuses a declared file outside the document limits.
 */
export class AdmissionsReserveEvidenceItemDto extends AdmissionsEvidenceIntentDto {
  @ApiProperty({
    maxLength: 120,
    description: 'Declared MIME type; must be an allowed document type',
    example: 'application/pdf',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  @Matches(/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i)
  mime_type!: string;

  @ApiProperty({
    minimum: 1,
    maximum: ADMISSIONS_EVIDENCE_MAX_BYTES,
    description: 'Declared size in bytes',
  })
  @IsInt()
  @Min(1)
  @Max(ADMISSIONS_EVIDENCE_MAX_BYTES)
  size_bytes!: number;
}

/** Confirm that the reserved object arrived in custody. Receipt only, never verification. */
export class AdmissionsConfirmEvidenceReceiptDto extends AdmissionsEvidenceIntentDto {}

/** Staff verification of a RECEIVED item; a separate fact from receipt. */
export class AdmissionsVerifyEvidenceItemDto extends AdmissionsEvidenceIntentDto {
  @ApiProperty({ enum: ADMISSIONS_EVIDENCE_VERIFICATION_STATES })
  @IsIn(ADMISSIONS_EVIDENCE_VERIFICATION_STATES)
  verification_state!: (typeof ADMISSIONS_EVIDENCE_VERIFICATION_STATES)[number];
}

/** One evidence item. It carries no verification field and no evidence content. */
export class AdmissionsEvidenceItemViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  application_id!: string;

  @ApiProperty({ format: 'uuid' })
  evidence_request_id!: string;

  @ApiProperty({ maxLength: 80 })
  purpose!: string;

  @ApiProperty({ minimum: 1 })
  item_version!: number;

  @ApiProperty({ enum: ['RESERVED', 'RECEIVED'] })
  receipt_state!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  reservation_expires_at!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  received_at!: Date | null;

  @ApiProperty({ maxLength: 120 })
  intent_id!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: Date;
}

/** One-purpose, short-lived upload capability issued by the backend. */
export class AdmissionsEvidenceUploadCapabilityDto {
  @ApiProperty({ description: 'Signed upload URL for exactly this item' })
  upload_url!: string;

  @ApiProperty({ description: 'Seconds until the capability expires' })
  expires_in!: number;
}

export class AdmissionsEvidenceReservationViewDto {
  @ApiProperty({ type: AdmissionsEvidenceItemViewDto })
  item!: AdmissionsEvidenceItemViewDto;

  @ApiProperty({
    type: AdmissionsEvidenceUploadCapabilityDto,
    nullable: true,
    description:
      'Null on a replay: a capability is issued once and never re-minted',
  })
  upload!: AdmissionsEvidenceUploadCapabilityDto | null;
}

export class AdmissionsEvidenceVerificationViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  evidence_item_id!: string;

  @ApiProperty({ minimum: 1 })
  verification_version!: number;

  @ApiProperty({ enum: ADMISSIONS_EVIDENCE_VERIFICATION_STATES })
  verification_state!: string;

  @ApiProperty({ maxLength: 120 })
  intent_id!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: Date;
}
