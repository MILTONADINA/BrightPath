import {
  IsArray,
  IsString,
  IsOptional,
  IsDateString,
  ArrayMaxSize,
  MaxLength,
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
    description:
      'Signed pull cursor from the previous pack (FR-016). Omit for a full pull.',
    maxLength: 2048,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  cursor?: string;

  @ApiPropertyOptional({
    description:
      'Refused (SYNC.CURSOR.RESYNC_REQUIRED). Raw timestamps are not accepted; use cursor.',
    example: '2026-01-01T00:00:00.000Z',
    deprecated: true,
  })
  @IsOptional()
  @IsDateString()
  since?: string;
}
