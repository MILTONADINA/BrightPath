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
  ValidateIf,
} from 'class-validator';

/**
 * Approve or reject a leave request (BP-BOARDING-LEAVE-APPROVE-001). A reject
 * must carry a reason; an approve needs none. An approve must name the custody
 * snapshot the approver reviewed; a changed custody refuses with CUSTODY_CHANGED.
 * Every decision carries an intent_id: a replay returns the stored decision.
 */
export class DecideLeaveDto {
  @ApiProperty({ enum: ['APPROVE', 'REJECT'] })
  @IsIn(['APPROVE', 'REJECT'])
  decision!: 'APPROVE' | 'REJECT';

  @ApiProperty({
    description: 'Required when decision is REJECT',
    required: false,
    maxLength: 1000,
  })
  @ValidateIf((o: DecideLeaveDto) => o.decision === 'REJECT')
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason?: string;

  @ApiProperty({
    description:
      'Custody snapshot digest (SHA-256 hex) the approver reviewed; required when decision is APPROVE',
    required: false,
    maxLength: 64,
  })
  @ValidateIf((o: DecideLeaveDto) => o.decision === 'APPROVE')
  @IsString()
  @Matches(/^[0-9a-f]{64}$/)
  custody_snapshot_ref?: string;

  @ApiProperty({
    description:
      'Client intent id; a replay with the same id and payload returns the stored decision',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

/** Appeal of a rejected leave decision (BP-BOARDING-LEAVE-APPROVE-001). */
export class AppealLeaveDto {
  @ApiProperty({ description: 'Reason for the appeal', maxLength: 1000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;

  @ApiProperty({
    maximum: 2147483647,
    description: 'Decision version the appellant read; must be current',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({
    description: 'Client-generated idempotency key for this appeal',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}

/** Correction of a decided leave (BP-BOARDING-LEAVE-APPROVE-001). */
export class CorrectLeaveDto extends AppealLeaveDto {}
