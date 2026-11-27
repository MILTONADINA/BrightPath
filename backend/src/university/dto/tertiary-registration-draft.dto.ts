import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const CATALOGUE_KEY = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export enum DraftChoiceMode {
  LEARNER_CHOICE = 'learner_choice',
  ADMINISTRATOR_PLACEMENT = 'administrator_placement',
}

export class DraftScopeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Learner the draft belongs to' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(CATALOGUE_KEY)
  programme_key!: string;

  @ApiProperty({ maxLength: 64 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(CATALOGUE_KEY)
  period_key!: string;
}

export class DraftSelectionDto {
  @ApiProperty({ format: 'uuid', description: 'Published offering selected' })
  @IsUUID()
  offering_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Exact section chosen; retained by the draft but no seat is allocated until the independent commit',
  })
  @IsOptional()
  @IsUUID()
  section_id?: string;
}

/** FR-023 / BP-TERTIARY-REGISTRATION-DRAFT-001: create or replace one server draft. Reserves nothing. */
export class SaveRegistrationDraftDto extends DraftScopeDto {
  @ApiProperty({ description: 'Idempotency key for this draft change' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ enum: DraftChoiceMode })
  @IsEnum(DraftChoiceMode)
  choice_mode!: DraftChoiceMode;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'Draft version replaced; 0 when no draft exists yet',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ type: [DraftSelectionDto] })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => DraftSelectionDto)
  selections!: DraftSelectionDto[];
}

export class DiscardRegistrationDraftDto extends DraftScopeDto {
  @ApiProperty({ description: 'Idempotency key for this discard' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Draft version discarded',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;
}
