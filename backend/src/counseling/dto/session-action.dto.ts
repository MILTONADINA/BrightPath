import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsDateString,
  IsIn,
  MaxLength,
  MinLength,
} from 'class-validator';

/** The three kinds of session note the portal records. */
export const SESSION_NOTE_TYPES = [
  'observation',
  'intervention',
  'progress',
] as const;
export type SessionNoteType = (typeof SESSION_NOTE_TYPES)[number];

/** Body for POST /counseling/sessions/:id/complete. */
export class CompleteSessionDto {
  @ApiPropertyOptional({ description: 'Post-session summary.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  summary?: string;

  @ApiPropertyOptional({ description: 'Counselor recommendations.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  recommendations?: string;
}

/**
 * Body for POST /counseling/sessions/:id/cancel. The qualified name prevents
 * Swagger from incorrectly publishing the activities route's required reason.
 */
export class CounselingCancelSessionDto {
  @ApiPropertyOptional({ description: 'Reason for cancellation (audit only).' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}

/** Body for POST /counseling/sessions/:id/notes. */
export class AddSessionNoteDto {
  @ApiProperty({
    description: 'Kind of note being recorded.',
    enum: SESSION_NOTE_TYPES,
    example: 'observation',
  })
  @IsIn(SESSION_NOTE_TYPES)
  note_type!: SessionNoteType;

  @ApiProperty({ description: 'Free-text note content.' })
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  content!: string;
}

/** Body for POST /counseling/sessions/:id/follow-up. */
export class FollowUpDto {
  @ApiProperty({
    description: 'Follow-up date (YYYY-MM-DD or ISO).',
    example: '2026-06-18',
  })
  @IsDateString()
  followUpDate!: string;
}
