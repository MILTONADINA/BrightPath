import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyOtpDto {
  @ApiProperty({ description: 'Verification session identifier' })
  @IsString()
  verificationId!: string;

  @ApiProperty({ description: 'OTP code to verify' })
  @IsString()
  code!: string;

  @ApiProperty({ description: 'Phone number or email the OTP was sent to' })
  @IsString()
  identifier!: string;
}
