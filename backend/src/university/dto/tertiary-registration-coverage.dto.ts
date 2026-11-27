import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  REGISTRATION_COVERAGE_FAMILIES,
  type RegistrationCoverageFamily,
} from '../../academic/tertiary-registration.helper';

const FAMILY_VALUES: readonly string[] = REGISTRATION_COVERAGE_FAMILIES;

/** Independent mapping flags, one per outcome family. Absent means no mapping. */
export class RegistrationCoverageMappingsDto {
  @ApiPropertyOptional({
    description: 'Independent registration mapping present',
  })
  @IsOptional()
  @IsBoolean()
  registration?: boolean;

  @ApiPropertyOptional({ description: 'Independent timetable mapping present' })
  @IsOptional()
  @IsBoolean()
  timetable?: boolean;

  @ApiPropertyOptional({
    description: 'Independent attendance mapping present',
  })
  @IsOptional()
  @IsBoolean()
  attendance?: boolean;

  @ApiPropertyOptional({
    description: 'Independent progression mapping present',
  })
  @IsOptional()
  @IsBoolean()
  progression?: boolean;

  @ApiPropertyOptional({
    description: 'Independent examination mapping present',
  })
  @IsOptional()
  @IsBoolean()
  examination?: boolean;
}

/**
 * Body for POST /university/registration/coverage/classify (FR-001 / US-88.1).
 * Stateless classification: the body is a proposal, nothing is persisted.
 */
export class ClassifyRegistrationCoverageDto {
  @ApiProperty({
    description: 'Families whose own approval has been granted',
    enum: REGISTRATION_COVERAGE_FAMILIES,
    isArray: true,
  })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(REGISTRATION_COVERAGE_FAMILIES.length)
  @IsIn(FAMILY_VALUES, { each: true })
  approved!: RegistrationCoverageFamily[];

  @ApiProperty({
    description: 'Coverage the proposal asks to claim for each family',
    enum: REGISTRATION_COVERAGE_FAMILIES,
    isArray: true,
  })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(REGISTRATION_COVERAGE_FAMILIES.length)
  @IsIn(FAMILY_VALUES, { each: true })
  claims!: RegistrationCoverageFamily[];

  @ApiProperty({ type: RegistrationCoverageMappingsDto })
  @ValidateNested()
  @Type(() => RegistrationCoverageMappingsDto)
  mappings!: RegistrationCoverageMappingsDto;
}
