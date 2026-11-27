import { IsBoolean, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateConsentDto {
  @ApiProperty({ description: 'User identifier', format: 'uuid' })
  @IsUUID()
  userId!: string;

  @ApiProperty({
    description: 'Type of consent (e.g. marketing, analytics)',
    maxLength: 100,
  })
  @IsString()
  @MaxLength(100)
  consentType!: string;

  @ApiProperty({ description: 'Whether the consent is granted' })
  @IsBoolean()
  granted!: boolean;
}
