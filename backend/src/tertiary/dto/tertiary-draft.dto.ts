import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateBy,
} from 'class-validator';
import { TERTIARY_POLICY_KINDS } from '../tertiary-policy.helper';
import { TertiaryIntentDto } from './tertiary-base.dto';

export const OFFERING_AUDIENCES = ['public', 'group'] as const;

/** Every field a policy body of any kind may carry. */
const POLICY_FIELDS = new Set(
  (
    'authority version_label criteria_version appeal_window_days offer_validity_days ' +
    'prerequisites priority_rule offer_expiry_minutes on_expiry calculation_version ' +
    'outcomes support_interval_days consequences max_interval_days namespace ' +
    'include_year sequence_pad separator kinds minimum_impact scale_version ' +
    'rounding_version rounding_mode decimals repeat_treatment boundaries purposes ' +
    'channels recipients invitation_validity_days'
  ).split(' '),
);

export class TertiaryPolicyDraftDto extends TertiaryIntentDto {
  @ApiProperty({ enum: TERTIARY_POLICY_KINDS })
  @IsIn([...TERTIARY_POLICY_KINDS])
  policy_kind!: (typeof TERTIARY_POLICY_KINDS)[number];

  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  @ValidateBy({
    name: 'isPolicyFields',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'object' &&
        value !== null &&
        Object.keys(value).every((key) => POLICY_FIELDS.has(key)),
      defaultMessage: () => 'body carries a field no policy kind has',
    },
  })
  body!: Record<string, unknown>;
}

export class TertiaryOfferingDraftDto extends TertiaryIntentDto {
  @ApiProperty({ format: 'uuid', description: 'Academic programme id' })
  @IsUUID()
  programme_ref!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiProperty({ enum: OFFERING_AUDIENCES })
  @IsIn([...OFFERING_AUDIENCES])
  audience!: (typeof OFFERING_AUDIENCES)[number];

  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  published_from!: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  published_to?: Date;
}

export class TertiaryDraftPublicationDto extends TertiaryIntentDto {
  @ApiProperty({
    minimum: 1,
    description: 'Version of the draft the publisher read',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  draft_version!: number;
}

export class TertiaryDraftView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() subject_key!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: 'object', additionalProperties: true })
  content!: Record<string, unknown>;
  @ApiProperty() created_at!: string;
  @ApiProperty({ description: 'Newest unpublished draft by another person' })
  publishable!: boolean;
}

export class TertiaryDraftWriteView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() replayed!: boolean;
}

export class TertiaryDraftPageView {
  @ApiProperty({ type: [TertiaryDraftView], maxItems: 100 })
  data!: TertiaryDraftView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}

export class TertiaryPublicationView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) draft_id!: string;
  @ApiProperty({ format: 'uuid' }) result_id!: string;
  @ApiProperty() replayed!: boolean;
}
