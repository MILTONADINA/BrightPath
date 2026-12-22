import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  IsIn,
} from 'class-validator';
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
