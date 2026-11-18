import { ApiProperty } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import { GradingScaleRoundingDto } from './grading-scale-version.dto';

/**
 * FR-005 / FR-006: wire shape of one result_mappings row. Decimal columns
 * serialize as JSON strings; timestamps as ISO strings.
 */
export class ResultMappingRowResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) grade_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ format: 'uuid' }) scale_version_id!: string;
  @ApiProperty({ type: String, description: 'Decimal(6,2) as a JSON string' })
  source_marks!: Prisma.Decimal;
  @ApiProperty() source_max_marks!: number;
  @ApiProperty({ type: String, description: 'Exact decimal as a JSON string' })
  source_percent!: Prisma.Decimal;
  @ApiProperty({ example: 'percent' }) unit!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ type: String, description: 'Decimal(10,4) as a JSON string' })
  points!: Prisma.Decimal;
  /** Stored jsonb: the scale's declared rounding stage, or null. */
  @ApiProperty({ type: GradingScaleRoundingDto, nullable: true })
  rounding_applied!: Prisma.JsonValue | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes!: string | null;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}
