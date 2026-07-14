import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Portal CreateOptionGroupData (apps/portal/src/lib/subjects.ts). */
export class CreateOptionGroupDto {
  @ApiProperty({ example: 'Sciences' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  min_selections!: number;

  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  max_selections!: number;

  // Bound the array size and per-element length — consistent with the scalar
  // @MaxLength caps above — so a very large array of very long strings can't
  // bloat the array/jsonb column (storage/memory-pressure vector).
  @ApiProperty({ type: [String], example: ['grade_7', 'grade_8'] })
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  applicable_levels!: string[];
}
