import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsOptional, IsUUID } from 'class-validator';

/** Approved separately authorized purposes (features/feature-09 FR-004). */
export const EVIDENCE_HOLD_PURPOSES = ['safeguarding', 'dispute'] as const;
export type EvidenceHoldPurpose = (typeof EVIDENCE_HOLD_PURPOSES)[number];

/** Every hold states its expiry: open-ended legal hold, or time-limited. */
export const EVIDENCE_HOLD_KINDS = ['legal_hold', 'time_limited'] as const;
export type EvidenceHoldKind = (typeof EVIDENCE_HOLD_KINDS)[number];

/** features/feature-09 FR-004 (BP-COMMS-EVIDENCE-PRESERVE-001). */
export class CreateEvidenceHoldDto {
  @ApiProperty({
    description: 'Idempotency key for this hold request',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Conversation of the held message',
    format: 'uuid',
  })
  @IsUUID()
  conversation_id!: string;

  @ApiProperty({ description: 'The message to preserve', format: 'uuid' })
  @IsUUID()
  message_id!: string;

  @ApiProperty({ enum: EVIDENCE_HOLD_PURPOSES })
  @IsIn(EVIDENCE_HOLD_PURPOSES)
  purpose!: EvidenceHoldPurpose;

  @ApiProperty({ enum: EVIDENCE_HOLD_KINDS })
  @IsIn(EVIDENCE_HOLD_KINDS)
  hold_kind!: EvidenceHoldKind;

  @ApiPropertyOptional({
    description:
      'Expiry instant; required for time_limited, refused for legal_hold',
    format: 'date-time',
  })
  @IsOptional()
  @IsISO8601()
  hold_until?: string;
}

export class EvidenceHoldResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  message_id!: string;

  @ApiProperty({ enum: EVIDENCE_HOLD_PURPOSES })
  purpose!: string;

  @ApiProperty({ enum: EVIDENCE_HOLD_KINDS })
  hold_kind!: string;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  hold_until!: Date | null;

  @ApiProperty({ format: 'date-time' })
  created_at!: Date;
}
