import {
  IsString,
  IsOptional,
  IsBoolean,
  IsEmail,
  IsInt,
  Length,
  Min,
  MaxLength,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateSchoolDto {
  @ApiPropertyOptional({
    description:
      'School name (appends a display-name version; needs base_version and intent_id)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({
    description: 'Latest school name version the caller saw (compare-and-set)',
    minimum: 0,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  base_version?: number;

  @ApiPropertyOptional({
    description:
      'Idempotency id for a rename; a replay returns the same version',
    minLength: 16,
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @Length(16, 200)
  intent_id?: string;

  // schools.address is an unbounded text column; cap free-text to avoid
  // multi-MB writes (consistent with CreateSchoolDto and other DTO bounds).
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

  @ApiPropertyOptional({ description: 'School type' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string;

  @ApiPropertyOptional({ description: 'Whether the school is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
