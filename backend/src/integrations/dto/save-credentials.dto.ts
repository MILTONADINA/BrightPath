import { IsString, IsObject } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SaveCredentialsDto {
  @ApiProperty({ description: 'Integration type (e.g. payment, sms, email)' })
  @IsString()
  type!: string;

  @ApiProperty({
    description: 'Integration provider (e.g. mpesa, twilio, sendgrid)',
  })
  @IsString()
  provider!: string;

  @ApiProperty({ description: 'Provider-specific credentials object' })
  @IsObject()
  credentials!: Record<string, unknown>;
}
