import { IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RequestDataExportDto {
  @ApiProperty({ description: 'User identifier', format: 'uuid' })
  @IsUUID()
  userId!: string;

  @ApiPropertyOptional({
    description: 'Export format (e.g. json, csv)',
    default: 'json',
  })
  @IsOptional()
  @IsString()
  format?: string;
}
