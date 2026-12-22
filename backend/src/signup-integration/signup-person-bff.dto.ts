import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  IsIn,
} from 'class-validator';
import {
  INSTITUTION_TYPES,
  type InstitutionType,
} from '../organization/organization-institutions-taxonomy.constants';
export class SignupBffRegisterDto {
  @ApiProperty({ format: 'email', maxLength: 320 })
  @IsEmail()
  @MaxLength(320)
  email!: string;
  @ApiProperty({ minLength: 12, maxLength: 1024, writeOnly: true })
  @IsString()
  @MinLength(12)
  @MaxLength(1024)
  password!: string;
}
export class SignupBffConfirmDto {
  @ApiProperty({ pattern: '^\\d{6}$', writeOnly: true })
  @IsString()
  @Matches(/^\d{6}$/)
  code!: string;
}
export class SignupBffProgressDto {
  @ApiProperty({ enum: ['register', 'confirm_email', 'school_details'] })
  @IsIn(['register', 'confirm_email', 'school_details'])
  stage!: 'register' | 'confirm_email' | 'school_details';
}
export class SignupBffSchoolDto {
  @ApiProperty({ minLength: 2, maxLength: 255 })
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  name!: string;
  @ApiProperty({ pattern: '^[A-Z]{2}$' })
  @IsString()
  @Matches(/^[A-Z]{2}$/)
  country_code!: string;
  @ApiProperty({ enum: INSTITUTION_TYPES })
  @IsIn(INSTITUTION_TYPES)
  institution_type!: InstitutionType;
  @ApiProperty({ enum: ['standalone', 'group'] })
  @IsIn(['standalone', 'group'])
  topology!: 'standalone' | 'group';
  @ApiProperty({ minimum: 0, maximum: 2147483647 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  expected_student_count!: number;
  /** Fresh account authentication for the school session; never stored. */
  @ApiProperty({ minLength: 12, maxLength: 1024, writeOnly: true })
  @IsString()
  @MinLength(12)
  @MaxLength(1024)
  password!: string;
}
export class SignupBffSchoolOpenedDto {
  @ApiProperty({ enum: ['open'] })
  @IsIn(['open'])
  stage!: 'open';
  @ApiProperty({ format: 'uuid' })
  @IsString()
  schoolId!: string;
  @ApiProperty({ format: 'date-time' })
  @IsString()
  trialEndsAt!: string;
}
