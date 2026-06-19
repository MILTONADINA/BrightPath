import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Body for PATCH /assignments/:id/draft — a STUDENT saving an in-progress draft
 * of their own work (status 'draft', NOT 'submitted').
 *
 * tenant_id and the owning student are derived server-side from the JWT
 * (req.user.tenant_id / req.user.sub → students.profile_id), NEVER from the
 * client body, so neither is accepted here. Both fields are optional because a
 * draft may be empty, text-only, or carry just a note while the student works.
 */
export class SaveDraftDto {
  @ApiPropertyOptional({ description: 'The text body of the draft.' })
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
