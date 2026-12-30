import { ApiProperty, OmitType } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Issue a minimum-data referral. There is no field for the health record, the
 * diagnosis or the treatment: a referral never publishes the whole record
 * (BP-HEALTH-REFERRAL-001).
 */
export class IssueClinicalReferralDto {
  @ApiProperty({ format: 'uuid', description: 'Learner UUID' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Client intent id for replay' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 64, description: 'Recipient reference (registry)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  recipient_ref!: string;

  @ApiProperty({ maxLength: 32, description: 'Referral purpose code' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  purpose_code!: string;

  @ApiProperty({
    maxLength: 500,
    description: 'Minimum data for the recipient',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  minimum_summary!: string;
}

/** Update a referral: appends the next version; the learner stays bound to the referral. */
export class UpdateClinicalReferralDto extends OmitType(
  IssueClinicalReferralDto,
  ['learner_id'] as const,
) {
  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Version the update is based on',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version_no!: number;
}
