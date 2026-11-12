import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class AlumniListQueryDto {
  @ApiPropertyOptional({ minimum: 1900, maximum: 3000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1900)
  @Max(3000)
  graduationYear?: number;

  /**
   * Deprecated (feature 45 FR-001/FR-002): directory search moved to
   * GET /alumni/directory. Any value answers 404 RELEASE.OPERATION.DISABLED
   * (alumni-legacy-directory.helper.ts). Still declared so the refusal is the
   * registered disabled response, not a 400 for an unknown property.
   */
  @ApiPropertyOptional({
    maxLength: 255,
    deprecated: true,
    description:
      'Deprecated: directory search moved to GET /alumni/directory; any value answers 404 RELEASE.OPERATION.DISABLED.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque continuation cursor' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  after?: string;
}
