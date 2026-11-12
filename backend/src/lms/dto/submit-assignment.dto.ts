import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * Body for POST /lms/assignments/:id/submit (deprecated; Feature 64 legacy cutover).
 *
 * The route delegates to the one attempt service, so it carries the durable intent
 * (`intent_id`, plus the Idempotency-Key header). The free-form `file_urls` list is
 * retired (FR-007, BP-BLUEPRINT-0399-AC-001): it is accepted only empty, and any URL
 * answers LMS.ASSIGNMENT.LEGACY_PATH_DENIED. The student and tenant are resolved from
 * the JWT, never the client.
 */
export class SubmitAssignmentDto {
  @ApiProperty({ format: 'uuid', description: 'Stable client intent id; a retry reuses it' })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({ maxLength: 20000 })
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  submission_text?: string;

  @ApiPropertyOptional({
    type: [String],
    maxItems: 0,
    deprecated: true,
    description: 'Retired: must be absent or empty; attach opaque file ids via POST /assignments/:id/attempts',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(2048, { each: true })
  file_urls?: string[];
}
