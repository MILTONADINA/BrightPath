import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/** POST /university/exams/periods/:id/supersede (FR-003 versioned correction). */
export class SupersedeExamPeriodDto {
  @ApiProperty({
    description: 'Registration window opens (absolute instant, ISO 8601)',
    example: '2026-05-01T00:00:00+03:00',
  })
  @IsDateString()
  @IsNotEmpty()
  window_opens_at!: string;

  @ApiProperty({
    description:
      'Registration window closes (absolute instant, ISO 8601); must be after opens',
    example: '2026-05-15T00:00:00+03:00',
  })
  @IsDateString()
  @IsNotEmpty()
  window_closes_at!: string;

  @ApiPropertyOptional({
    description: 'Whether the opening instant itself is inside the window',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  window_start_inclusive?: boolean;

  @ApiPropertyOptional({
    description: 'Whether the closing instant itself is inside the window',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  window_end_inclusive?: boolean;

  @ApiPropertyOptional({ description: 'Optional corrected period name' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;
}
