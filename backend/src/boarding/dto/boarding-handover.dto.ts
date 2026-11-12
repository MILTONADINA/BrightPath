import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/** Grants a named recipient explicit authority to take a learner's custody (BP-BOARDING-HANDOVER-001). */
export class CreateRecipientAuthorizationDto {
  @ApiProperty({
    description: 'Client-generated idempotency key for this authorization',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Learner whose custody may be handed over',
    format: 'uuid',
  })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    description: 'Full name of the authorized recipient',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  recipient_name!: string;

  @ApiProperty({
    description: 'Relationship of the recipient to the learner',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  recipient_relationship!: string;

  @ApiPropertyOptional({
    description:
      'Platform user of the recipient, when one exists; used for separation of duties',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  recipient_user_id?: string;
}

/** Opens the human safety case for a recipient whose authority is disputed. */
export class DisputeRecipientAuthorizationDto {
  @ApiProperty({
    description: 'Client-generated idempotency key for this dispute',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Why the recipient authority is disputed',
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

/**
 * Custody handover of a departed learner. The recipient is referenced by an
 * explicit authorization id only: there is no guardian label, contact number
 * or free-text recipient field, so none can authorize the handover.
 */
export class RecordHandoverDto {
  @ApiProperty({
    description: 'Client-generated idempotency key for this handover',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'The departed leave being handed over',
    format: 'uuid',
  })
  @IsUUID()
  leave_id!: string;

  @ApiProperty({
    description: 'Active recipient authorization that the handover is made to',
    format: 'uuid',
  })
  @IsUUID()
  recipient_authorization_id!: string;

  @ApiProperty({
    description: 'Observed handover time (ISO 8601)',
    example: '2026-03-25T08:10:00Z',
  })
  @IsDateString()
  handed_over_at!: string;

  @ApiProperty({
    description:
      'Reference to the minimum evidence kept for the handover (no contact data)',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  evidence_ref!: string;
}
