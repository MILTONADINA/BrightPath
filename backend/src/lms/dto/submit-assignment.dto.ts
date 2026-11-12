import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/**
 * Body for POST /lms/assignments/:id/submit.
 *
 * Mirrors the portal's `submitAssignment` input: free-text answer plus an
 * optional list of already-uploaded file URLs (stored in the JSON
 * file_urls column). The student and tenant are resolved from the JWT, never
 * the client.
 */
export class SubmitAssignmentDto {
  @ApiPropertyOptional({ maxLength: 50000 })
  @IsOptional()
  @IsString()
  @MaxLength(50000)
  submission_text?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(2048, { each: true })
  file_urls?: string[];
}
