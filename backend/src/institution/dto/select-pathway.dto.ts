import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * Portal selectPathway body (Omit<StudentPathwaySelection,'id'|'tenant_id'|
 * 'created_at'>). status / approved_by / approved_at are accepted (the global
 * forbidNonWhitelisted pipe rejects unknown keys) but IGNORED — a new selection
 * is always created 'pending' and cannot self-approve.
 */
export class SelectPathwayDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  pathway_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  // Bound array size + per-element length so an unbounded payload can't bloat
  // the jsonb/array column (storage/memory-pressure vector).
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  selected_electives?: string[];

  @ApiPropertyOptional({ example: '2026-07-14' })
  @IsOptional()
  @IsDateString()
  selection_date?: string;

  @ApiPropertyOptional({ description: 'Ignored — always created pending' })
  @IsOptional()
  @IsIn(['pending', 'approved', 'rejected'])
  status?: string;

  @ApiPropertyOptional({ description: 'Ignored on create' })
  @IsOptional()
  @IsUUID()
  approved_by?: string;

  @ApiPropertyOptional({ description: 'Ignored on create' })
  @IsOptional()
  @IsDateString()
  approved_at?: string;
}
