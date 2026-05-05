import {
  IsArray,
  IsString,
  IsOptional,
  IsDateString,
  ArrayMaxSize,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OfflinePackRequestDto {
  @ApiProperty({
    description: 'List of table names to include in the offline pack',
    example: ['students', 'classes', 'subjects'],
    maxItems: 20,
  })
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(20)
  tables!: string[];

  @ApiPropertyOptional({
    description: 'ISO date string to get records modified since this timestamp',
    example: '2026-01-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString()
  since?: string;
}
