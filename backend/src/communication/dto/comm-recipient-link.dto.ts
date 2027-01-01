import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** The purposes a recipient relationship can grant (features/feature-09 FR-015). */
export const RECIPIENT_LINK_PURPOSES = [
  'guardian_messaging',
  'payer_notices',
  'pickup_coordination',
  'emergency_contact',
] as const;
export type RecipientLinkPurpose = (typeof RECIPIENT_LINK_PURPOSES)[number];

export const RECIPIENT_LINK_ACTIONS = ['dispute', 'narrow', 'revoke'] as const;
export type RecipientLinkAction = (typeof RECIPIENT_LINK_ACTIONS)[number];

export class EstablishRecipientLinkDto {
  @ApiProperty({
    description: 'The acting school; it narrows what may be changed',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Idempotency key for this relationship',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Learner (student id)', format: 'uuid' })
  @IsUUID()
  learner_ref!: string;

  @ApiProperty({
    description: 'Guardian or payer (guardian id)',
    format: 'uuid',
  })
  @IsUUID()
  person_ref!: string;

  @ApiProperty({ enum: RECIPIENT_LINK_PURPOSES })
  @IsIn(RECIPIENT_LINK_PURPOSES)
  purpose!: RecipientLinkPurpose;

  @ApiProperty({ description: 'Start of the effective interval (ISO 8601)' })
  @IsDateString()
  effective_from!: string;
}

export class ChangeRecipientLinkDto {
  @ApiProperty({
    description: 'The acting school; it narrows what may be changed',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Idempotency key for this change (FR-026)',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    description: 'Version the caller last read (compare-and-set)',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ enum: RECIPIENT_LINK_ACTIONS })
  @IsIn(RECIPIENT_LINK_ACTIONS)
  action!: RecipientLinkAction;

  @ApiProperty({ description: 'Why the link is changed', maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({
    description: 'Required for narrow; the new end of the interval',
  })
  @IsOptional()
  @IsDateString()
  effective_to?: string;
}

export class RecipientLinkCheckQueryDto {
  @ApiProperty({ description: 'Learner (student id)', format: 'uuid' })
  @IsUUID()
  learner_ref!: string;

  @ApiProperty({
    description: 'Guardian or payer (guardian id)',
    format: 'uuid',
  })
  @IsUUID()
  person_ref!: string;

  @ApiProperty({ enum: RECIPIENT_LINK_PURPOSES })
  @IsIn(RECIPIENT_LINK_PURPOSES)
  purpose!: RecipientLinkPurpose;
}

export class RecipientLinkResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() learner_ref!: string;
  @ApiProperty() person_ref!: string;
  @ApiProperty({ enum: RECIPIENT_LINK_PURPOSES }) purpose!: string;
  @ApiProperty() state!: string;
  @ApiProperty() effective_from!: Date;
  @ApiPropertyOptional() effective_to!: Date | null;
  @ApiProperty() version!: number;
}
