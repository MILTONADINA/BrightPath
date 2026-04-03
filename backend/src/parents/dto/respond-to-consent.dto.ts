import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum ConsentResponseEnum {
  APPROVED = 'approved',
  DENIED = 'denied',
}

export class RespondToConsentDto {
  @ApiProperty({ description: 'Consent response', enum: ConsentResponseEnum })
  @IsEnum(ConsentResponseEnum)
  response!: 'approved' | 'denied';
}
