import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsObject, MaxLength } from 'class-validator';

export class LogEntitlementDenialDto {
  @ApiProperty({ description: 'Feature key that was denied' })
  @IsString()
  @MaxLength(255)
  featureKey!: string;

  @ApiProperty({ description: 'Reason for the denial' })
  @IsString()
  @MaxLength(2000)
  denialReason!: string;

  @ApiPropertyOptional({ description: 'Action that was requested' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  requestedAction?: string;

  @ApiPropertyOptional({ description: 'Additional metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
