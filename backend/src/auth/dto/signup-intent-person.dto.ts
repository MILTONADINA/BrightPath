import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class SignupPersonRegisterDto {
  @ApiProperty({ format: 'email', maxLength: 320 })
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @ApiProperty({ minLength: 12, maxLength: 1024, writeOnly: true })
  @IsString()
  @MinLength(12)
  @MaxLength(1024)
  password!: string;

  @ApiProperty({
    enum: ['email_password', 'phone', 'social'],
    description:
      'Phone/social explicitly refuse; only email_password is implemented.',
  })
  @IsIn(['email_password', 'phone', 'social'])
  method!: string;
}
export class SignupPersonResendDto {
  @ApiProperty({ format: 'email', maxLength: 320 })
  @IsEmail()
  @MaxLength(320)
  email!: string;
}
export class SignupPersonConfirmDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  challenge_id!: string;

  @ApiProperty({ pattern: '^\\d{6}$', writeOnly: true })
  @IsString()
  @Matches(/^\d{6}$/)
  code!: string;
}
export class SignupPersonAcceptedDto {
  @ApiProperty({
    enum: [true],
    description:
      'Opaque acceptance; never a delivery or account-existence claim.',
  })
  accepted!: true;

  @ApiProperty({
    format: 'uuid',
    description: 'Fresh correlation, including for missing/existing addresses.',
  })
  challenge_id!: string;
}
export class SignupPersonConfirmedDto {
  @ApiProperty({
    enum: [true],
    description: 'Email proof only; no school/session/grant.',
  })
  confirmed!: true;
}
