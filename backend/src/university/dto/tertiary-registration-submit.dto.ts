import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  IsInt,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { CommitTertiaryRegistrationDto } from './tertiary-registration-commit.dto';
import { TertiaryRegistrationAccommodationClaimDto } from './tertiary-registration-evaluate.dto';

/** The catalogue, achievement and timetable versions the caller validated against. */
export class ValidatedVersionsDto {
  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'Latest catalogue publication version read',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  catalogue!: number;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: "Number of the learner's achievement versions read",
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  achievement!: number;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'Number of published offering slots read for the learner term',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  timetable!: number;
}

/**
 * FR-003 / FR-005 / BP-BLUEPRINT-0505-001: submit one registration for validation
 * against one consistent snapshot and, only if every predicate holds, commit it.
 * base_version is the membership version; validated_versions are the rest.
 * The inherited all_or_none flag (FR-008) decides whether a full course refuses
 * the whole intent or only that course's outcome. Optional accommodation claims
 * (FR-004) must each be current under the policy-named authority; a claim of a
 * committed course is consumed in the same transaction.
 */
export class SubmitTertiaryRegistrationDto extends CommitTertiaryRegistrationDto {
  @ApiProperty({ type: ValidatedVersionsDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => ValidatedVersionsDto)
  validated_versions!: ValidatedVersionsDto;

  @ApiPropertyOptional({
    type: [TertiaryRegistrationAccommodationClaimDto],
    maxItems: 20,
    description:
      'Optional accommodation claims; an offering with no claim requires no accommodation',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => TertiaryRegistrationAccommodationClaimDto)
  accommodations?: TertiaryRegistrationAccommodationClaimDto[];
}
