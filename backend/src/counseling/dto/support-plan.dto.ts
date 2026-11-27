import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const PLAN_GOALS_MAX = 10;
export const PLAN_TEXT_MAX_LENGTH = 280;
export const CONSENT_REF_MAX_LENGTH = 120;

/** A saved support plan version (FR-006). Goals are professional plan text, never note text. */
export class UpsertSupportPlanDto {
  @ApiProperty({
    type: [String],
    minItems: 1,
    maxItems: PLAN_GOALS_MAX,
    description: 'Plan goals; each at most 280 characters',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(PLAN_GOALS_MAX)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(PLAN_TEXT_MAX_LENGTH, { each: true })
  goals!: string[];

  @ApiPropertyOptional({
    maximum: 2147483647,
    description: 'Version the caller edited; stale base returns 409',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version?: number;

  @ApiProperty({ format: 'uuid', description: 'Request intent' })
  @IsUUID()
  intent_id!: string;
}

export class SupportPlanDto {
  @ApiProperty({ format: 'uuid' })
  case_id!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty({ type: [String] })
  goals!: string[];
}

/**
 * Shares one action with one recipient. The action text is the professional's own
 * wording for that recipient; the DTO has no case, note or learner-detail field.
 */
export class ShareSupportActionDto {
  @ApiProperty({
    maxLength: PLAN_TEXT_MAX_LENGTH,
    description: 'Action the recipient may see; not copied from a note',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(PLAN_TEXT_MAX_LENGTH)
  action!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Recipient principal (a class teacher of the learner)',
  })
  @IsUUID()
  recipient_principal_id!: string;

  @ApiProperty({
    maxLength: CONSENT_REF_MAX_LENGTH,
    description: 'Reference to the recorded consent for this share',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(CONSENT_REF_MAX_LENGTH)
  @Matches(/\S/)
  consent_ref!: string;

  @ApiProperty({ format: 'uuid', description: 'Request intent' })
  @IsUUID()
  intent_id!: string;
}

export class SupportActionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  recipient_principal_id!: string;

  @ApiProperty({ example: 'SHARED' })
  state!: string;
}

/** An authorized safety action. It is not subject to share revocation (FR-006). */
export class SafetyActionDto {
  @ApiProperty({ example: 'WELFARE_CHECK', description: 'Closed action code' })
  @IsString()
  @Matches(/^[A-Z][A-Z_]{2,39}$/)
  action_code!: string;

  @ApiProperty({ format: 'uuid', description: 'Recipient principal' })
  @IsUUID()
  recipient_principal_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Request intent' })
  @IsUUID()
  intent_id!: string;
}

export class SafetyActionRecordDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  action_code!: string;

  @ApiProperty({ format: 'uuid' })
  recipient_principal_id!: string;

  @ApiProperty({ example: 'RECORDED' })
  state!: string;
}
