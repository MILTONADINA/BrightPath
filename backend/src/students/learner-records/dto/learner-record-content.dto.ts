import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * The content of one version. A response carries only the fields of its family.
 * The list is projected onto these properties, so a new content column is not
 * returned until it is declared here. Calendar days are `format: date`.
 */
export class LearnerRecordContentDto {
  @ApiPropertyOptional()
  title?: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;

  @ApiPropertyOptional({ description: 'Achievement only' })
  achievement_type?: string;

  @ApiPropertyOptional({ format: 'date', description: 'Achievement only' })
  achievement_date?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  academic_year_id?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  term_id?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  award_name?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  competition_level?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  finishing_position?: string | null;

  @ApiPropertyOptional({ description: 'Certificate only' })
  certificate_type?: string;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  valid_until?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  certificate_number?: string | null;

  @ApiPropertyOptional({ format: 'uuid', description: 'Membership only' })
  team_id?: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  position?: string | null;

  @ApiPropertyOptional({ type: 'integer', nullable: true })
  jersey_number?: number | null;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  joined_date?: string | null;
}
