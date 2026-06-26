import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  ArrayMaxSize,
} from 'class-validator';

/**
 * Body for POST /settings/data-privacy/deletion-request. Records a GDPR-style
 * right-to-erasure request for the caller's own tenant. tenant_id and the
 * requester are derived from the JWT — never trusted from the body. The request
 * is recorded (audit-logged) and processed out-of-band; it never performs an
 * immediate, unattended hard-delete of tenant data.
 */
export class RequestDataDeletionDto {
  @ApiPropertyOptional({
    description: 'Optional reason for the data deletion request.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Optional data categories to delete (defaults to all).',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  categories?: string[];
}
