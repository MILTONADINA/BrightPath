import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

/**
 * Approve or reject a leave request (BP-BOARDING-LEAVE-APPROVE-001). A reject
 * must carry a reason; an approve needs none.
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
}

/** Appeal of a rejected leave decision (BP-BOARDING-LEAVE-APPROVE-001). */
export class AppealLeaveDto {
  @ApiProperty({ description: 'Reason for the appeal', maxLength: 1000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;

  @ApiProperty({
    description: 'Decision version the appellant read; must be current',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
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
