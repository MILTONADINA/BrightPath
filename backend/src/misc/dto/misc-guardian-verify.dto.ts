import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString, IsUUID, Length } from 'class-validator';

export class CreateParentVerificationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  parent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ enum: ['phone', 'email'] })
  @IsEnum(['phone', 'email'])
  verification_method!: 'phone' | 'email';
}

export class SendOtpDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  parent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ enum: ['phone', 'email'] })
  @IsEnum(['phone', 'email'])
  method!: 'phone' | 'email';
}

export class ValidateOtpDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  parent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'OTP code to validate', example: '123456' })
  @IsString()
  @Length(4, 10)
  code!: string;
}
