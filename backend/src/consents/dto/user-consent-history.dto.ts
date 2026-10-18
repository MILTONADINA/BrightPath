import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  Matches,
  ValidateNested,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum UserConsentPurpose {
  PRIVACY_POLICY = 'privacy_policy',
  TERMS_OF_SERVICE = 'terms_of_service',
}

export class RecordUserConsentDto {
  @ApiProperty({ enum: UserConsentPurpose })
  @IsEnum(UserConsentPurpose)
  purpose!: UserConsentPurpose;

  @ApiProperty({ example: '2026-05-29' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  version!: string;

  @ApiProperty({ description: 'True accepts; false appends a withdrawal.' })
  @IsBoolean()
  accepted!: boolean;
}

export class RecordUserConsentsDto {
  @ApiProperty({ type: [RecordUserConsentDto], minItems: 1, maxItems: 10 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => RecordUserConsentDto)
  consents!: RecordUserConsentDto[];
}
