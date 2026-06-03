import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsUUID,
  IsArray,
  MaxLength,
} from 'class-validator';

export class GrantConsentDto {
  @ApiProperty({
    description: 'Consent type (e.g. analytics, marketing, data_processing)',
  })
  @IsString()
  @MaxLength(255)
  type!: string;

  @ApiPropertyOptional({ description: 'Consent version', default: '1.0' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  version?: string;
}

export class RevokeConsentDto {
  @ApiProperty({ description: 'Consent type to revoke' })
  @IsString()
  @MaxLength(255)
  type!: string;
}

export class BatchCheckConsentsDto {
  @ApiProperty({ description: 'List of user IDs to check', type: [String] })
  @IsArray()
  @IsUUID('4', { each: true })
  userIds!: string[];

  @ApiProperty({ description: 'Consent type to check' })
  @IsString()
  @MaxLength(255)
  type!: string;
}
