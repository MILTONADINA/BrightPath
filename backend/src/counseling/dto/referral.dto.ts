import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const REFERRAL_REASON_MAX_LENGTH = 280;

/**
 * The minimum a referrer submits (FR-004). There is no field for notes, risk
 * or attendance/grade/health/finance values; forbidNonWhitelisted rejects any
 * such field before the service runs.
 */
export class CreateReferralDto {
  @ApiProperty({ format: 'uuid', description: 'Learner in the caller school' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ maxLength: 40, example: 'wellbeing' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{0,39}$/)
  category_code!: string;

  @ApiPropertyOptional({ maxLength: REFERRAL_REASON_MAX_LENGTH })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(REFERRAL_REASON_MAX_LENGTH)
  reason_short?: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Referral intent; one referral per intent',
  })
  @IsUUID()
  intent_id!: string;
}

/** The referrer's view of a referral: status only (FR-002). */
export class ReferralStatusDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['submitted'] })
  @IsIn(['submitted'])
  status!: string;

  @ApiProperty({ format: 'date-time' })
  status_at!: string;
}

export class ReferralPageDto {
  @ApiProperty({ type: [ReferralStatusDto] })
  items!: ReferralStatusDto[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;
}

export class ReferralPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 25;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Last id from the prior page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}
