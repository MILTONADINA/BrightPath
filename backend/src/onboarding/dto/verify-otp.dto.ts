import { IsString, IsUUID, MaxLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyOtpDto {
  @ApiProperty({ description: 'Verification session identifier' })
  @IsUUID()
  verificationId!: string;

  @ApiProperty({ description: 'OTP code to verify' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'code must be a 6-digit number' })
  code!: string;

  @ApiProperty({ description: 'Phone number or email the OTP was sent to' })
  @IsString()
  @MaxLength(254)
  identifier!: string;
}
