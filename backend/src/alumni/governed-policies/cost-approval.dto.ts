import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import {
  ALUMNI_COMMUNICATION_PURPOSES,
  ALUMNI_PAID_CHANNELS,
  type AlumniCommunicationChannel,
  type AlumniCommunicationPurpose,
} from '../../common/capabilities/alumni-jobs-community.capabilities';
import { PolicyDecisionDto, PolicyEvidenceDto } from './governed-policy.dto';
import {
  COST_AMOUNT_PATTERN,
  COST_CURRENCY_PATTERN,
} from './cost-approval-helper';

export class CostApprovalRequestDto extends PolicyEvidenceDto {
  @ApiProperty({ enum: ALUMNI_COMMUNICATION_PURPOSES })
  @IsIn(ALUMNI_COMMUNICATION_PURPOSES)
  purpose!: AlumniCommunicationPurpose;

  @ApiProperty({ enum: ALUMNI_PAID_CHANNELS })
  @IsIn(ALUMNI_PAID_CHANNELS)
  channel!: AlumniCommunicationChannel;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  budgetReference!: string;

  @ApiProperty({
    description: 'Whole minor units of the currency, as exact decimal text',
    example: '250000',
  })
  @Matches(COST_AMOUNT_PATTERN)
  amountMinor!: string;

  @ApiProperty({ description: 'ISO 4217 code', example: 'KES' })
  @Matches(COST_CURRENCY_PATTERN)
  currency!: string;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  @ValidateIf((_, value) => value !== null)
  @IsISO8601()
  expiresAt!: string | null;
}

export class CostApprovalRevokeDto extends PolicyDecisionDto {
  @ApiProperty({ enum: ALUMNI_COMMUNICATION_PURPOSES })
  @IsIn(ALUMNI_COMMUNICATION_PURPOSES)
  purpose!: AlumniCommunicationPurpose;

  @ApiProperty({ enum: ALUMNI_PAID_CHANNELS })
  @IsIn(ALUMNI_PAID_CHANNELS)
  channel!: AlumniCommunicationChannel;
}
