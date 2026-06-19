import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Body for POST /assignments/:id/submit — a STUDENT submitting their own work.
 *
 * tenant_id and the submitting student are derived server-side from the JWT
 * (req.user.tenant_id / req.user.sub → students.profile_id), NEVER from the
 * client body, so neither is accepted here. Both fields are optional because a
 * submission may be text-only, file-only (attachments uploaded separately), or
 * carry just a note.
 */
export class CreateSubmissionDto {
  @ApiPropertyOptional({ description: 'The text body of the submission.' })
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  text_content?: string;

  @ApiPropertyOptional({ description: 'Optional note shown to the grader.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  submission_notes?: string;
}
