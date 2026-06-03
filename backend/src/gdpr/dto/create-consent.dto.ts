import { IsBoolean, IsString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateConsentDto {
  @ApiProperty({ description: 'User identifier', format: 'uuid' })
  @IsUUID()
  userId!: string;

  @ApiProperty({ description: 'Type of consent (e.g. marketing, analytics)' })
  @IsString()
  consentType!: string;

  @ApiProperty({ description: 'Whether the consent is granted' })
  @IsBoolean()
  granted!: boolean;
}
