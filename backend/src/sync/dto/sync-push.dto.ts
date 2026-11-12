import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class SyncPushDto {
  @ApiPropertyOptional({ description: 'Record ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiPropertyOptional({
    description: 'Updated at timestamp (ISO string)',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  updated_at?: string;

  @ApiPropertyOptional({ description: 'Client version tag', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  _version?: string;
}
