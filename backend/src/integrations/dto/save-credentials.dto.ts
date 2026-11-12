import { IsString, IsObject, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SaveCredentialsDto {
  @ApiProperty({
    description: 'Integration type (e.g. payment, sms, email)',
    maxLength: 50,
  })
  @IsString()
  @MaxLength(50)
  type!: string;

  @ApiProperty({
    description: 'Integration provider (e.g. mpesa, twilio, sendgrid)',
    maxLength: 50,
  })
  @IsString()
  @MaxLength(50)
  provider!: string;

  @ApiProperty({ description: 'Provider-specific credentials object' })
  @IsObject()
  credentials!: Record<string, unknown>;
}
