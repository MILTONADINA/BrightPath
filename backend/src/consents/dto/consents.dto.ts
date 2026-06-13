import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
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
  // R14-06: userIds drives a single `user_id = ANY(...)` $queryRaw; cap the IN-list
  // so a caller cannot force a multi-megabyte query plan. Mirrors PublishBulkGradesDto.
  @ApiProperty({
    description: 'List of user IDs to check (1..500)',
    type: [String],
    minItems: 1,
    maxItems: 500,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @IsUUID('4', { each: true })
  userIds!: string[];

  @ApiProperty({ description: 'Consent type to check' })
  @IsString()
  @MaxLength(255)
  type!: string;
}
