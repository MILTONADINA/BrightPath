import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDefined, IsInt, Min, ValidateNested } from 'class-validator';
import { CommitTertiaryRegistrationDto } from './tertiary-registration-commit.dto';

/** The catalogue, achievement and timetable versions the caller validated against. */
export class ValidatedVersionsDto {
  @ApiProperty({
    minimum: 0,
    description: 'Latest catalogue publication version read',
  })
  @IsInt()
  @Min(0)
  catalogue!: number;

  @ApiProperty({
    minimum: 0,
    description: "Number of the learner's achievement versions read",
  })
  @IsInt()
  @Min(0)
  achievement!: number;

  @ApiProperty({
    minimum: 0,
    description: 'Number of published offering slots read for the learner term',
  })
  @IsInt()
  @Min(0)
  timetable!: number;
}

/**
 * FR-003 / FR-005 / BP-BLUEPRINT-0505-001: submit one registration for validation
 * against one consistent snapshot and, only if every predicate holds, commit it.
 * base_version is the membership version; validated_versions are the rest.
 * The inherited all_or_none flag (FR-008) decides whether a full course refuses
 * the whole intent or only that course's outcome.
 */
export class SubmitTertiaryRegistrationDto extends CommitTertiaryRegistrationDto {
  @ApiProperty({ type: ValidatedVersionsDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => ValidatedVersionsDto)
  validated_versions!: ValidatedVersionsDto;
}
