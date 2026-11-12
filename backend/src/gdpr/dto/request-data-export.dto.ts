import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RequestDataExportDto {
  @ApiProperty({ description: 'User identifier', format: 'uuid' })
  @IsUUID()
  userId!: string;

  @ApiPropertyOptional({
    maxLength: 20,
    description: 'Export format (e.g. json, csv)',
    default: 'json',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  format?: string;
}
