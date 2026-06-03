import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SendOtpDto {
  @ApiProperty({ description: 'Phone number or email to send OTP to' })
  @IsString()
  identifier!: string;
}
