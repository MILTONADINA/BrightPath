import { IsBoolean, IsIn, IsString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export const GDPR_CONSENT_TYPES = [
  'data_processing',
  'data_storage',
  'marketing',
  'analytics',
  'third_party_sharing',
];

export class CreateConsentDto {
  @ApiProperty({ description: 'User identifier', format: 'uuid' })
  @IsUUID()
  userId!: string;

  @ApiProperty({
    description: 'Consent purpose from the closed product catalogue',
    enum: GDPR_CONSENT_TYPES,
  })
  @IsString()
  @IsIn(GDPR_CONSENT_TYPES)
  consentType!: string;

  @ApiProperty({ description: 'Whether the consent is granted' })
  @IsBoolean()
  granted!: boolean;
}
