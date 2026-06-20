import { IsArray, IsBoolean, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SaveMaintenanceConfigDto {
  @ApiProperty({ description: 'Whether maintenance mode is enabled' })
  @IsBoolean()
  enabled!: boolean;

  @ApiPropertyOptional({ description: 'Message to display during maintenance' })
  @IsOptional()
  @IsString()
  message?: string;

  @ApiPropertyOptional({
    description: 'Scheduled start time to auto-enable maintenance (ISO 8601)',
  })
  @IsOptional()
  @IsString()
  scheduled_start?: string;

  @ApiPropertyOptional({
    description: 'Scheduled end time to auto-disable maintenance (ISO 8601)',
  })
  @IsOptional()
  @IsString()
  scheduled_end?: string;

  @ApiPropertyOptional({
    description:
      'IP addresses allowed to bypass maintenance mode while enabled',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowed_ips?: string[];
}
