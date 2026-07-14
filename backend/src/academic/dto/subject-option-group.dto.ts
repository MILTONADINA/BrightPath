import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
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

  @ApiProperty({ type: [String], example: ['grade_7', 'grade_8'] })
  @IsArray()
  @IsString({ each: true })
  applicable_levels!: string[];
}
