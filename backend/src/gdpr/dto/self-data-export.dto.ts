import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Body for subject-initiated data export (POST /gdpr/me/data-export).
 * No userId field — the subject is derived from the authenticated JWT so a
 * data subject can only export their OWN data.
 */
export class SelfDataExportDto {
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
