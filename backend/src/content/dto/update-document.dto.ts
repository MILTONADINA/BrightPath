import {
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ArrayMaxSize,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { DOCUMENT_ACCESS_LEVELS } from '../documents-access';

/**
 * UpdateDocumentDto — PATCH /documents/:id body.
 *
 * Mirrors the portal `UpdateDocumentInput`. `folder` and `tags` have no backing
 * column on the `documents` table, so they are accepted (to honour the client
 * contract) but ignored on write. `document_type` maps to `category`
 * (VarChar(50)), `access_level` maps to `access_level` (VarChar(50)).
 */
export class UpdateDocumentDto {
  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  document_type?: string;

  @ApiPropertyOptional({
    description: 'Accepted for contract parity; not persisted (no column).',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  folder?: string;

  @ApiPropertyOptional({
    maxItems: 50,
    type: [String],
    description: 'Accepted for contract parity; not persisted (no column).',
  })
  @IsOptional()
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  @ArrayMaxSize(50)
  tags?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_public?: boolean;

  @ApiPropertyOptional({ enum: DOCUMENT_ACCESS_LEVELS })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  // R72: reject an arbitrary access_level (fail-closed contract; see guard).
  @IsIn(DOCUMENT_ACCESS_LEVELS)
  access_level?: string;
}
