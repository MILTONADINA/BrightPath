import {
  IsString,
  IsOptional,
  IsEmail,
  IsIn,
  Matches,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  INSTITUTION_LEVELS,
  type InstitutionLevel,
} from '../../common/institution-levels';

export class CreateSchoolDto {
  @ApiProperty({ description: 'School name' })
  @IsString()
  @MaxLength(255)
  name!: string;

  // schools.address is an unbounded text column; cap free-text to avoid
  // multi-MB writes (consistent with other free-text DTO bounds).
  @ApiPropertyOptional({ description: 'School address' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  address?: string;

  @ApiPropertyOptional({ description: 'School phone number' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string;

  // @IsEmail validates shape but does not bound length; schools.email is
  // VarChar(255), so cap it explicitly to fail-fast before the DB write.
  @ApiPropertyOptional({ description: 'School email address' })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional({ description: 'School type (e.g. primary, secondary)' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string;

  @ApiPropertyOptional({
    description:
      'Institution level (closed vocabulary); omitted leaves it unset',
    enum: INSTITUTION_LEVELS,
  })
  @IsOptional()
  @IsIn(INSTITUTION_LEVELS)
  level?: InstitutionLevel;

  @ApiPropertyOptional({ description: 'City, county, or region' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({
    description: 'Supported ISO 3166-1 alpha-2 country preset identifier',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{2}$/)
  country?: string;
}
