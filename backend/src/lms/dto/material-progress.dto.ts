import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsNumber,
  IsBoolean,
  IsInt,
  Min,
  Max,
} from 'class-validator';

/**
 * Body for POST /lms/materials/:materialId/progress.
 *
 * The portal sends `{ progress }` (0-100 percent). The optional fields allow
 * native/offline clients to report completion + time spent in one call.
 */
export class TrackMaterialProgressDto {
  @ApiProperty({ description: 'Progress percent (0-100)', example: 75 })
  @IsNumber()
  @Min(0)
  @Max(100)
  progress!: number;

  @ApiPropertyOptional({
    description: 'Whether the material is fully completed',
  })
  @IsOptional()
  @IsBoolean()
  completed?: boolean;

  @ApiPropertyOptional({
    description: 'Seconds spent on this access',
    example: 120,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  time_spent_seconds?: number;
}
