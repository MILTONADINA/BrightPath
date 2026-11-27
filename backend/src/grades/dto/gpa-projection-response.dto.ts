import { ApiProperty } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';

/**
 * Wire shape of one gpa_projections row. Decimal columns serialize as JSON
 * strings; timestamps as ISO strings.
 */
export class GpaProjectionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() rule_version_no!: number;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty() version_no!: number;
  @ApiProperty() content_address!: string;
  @ApiProperty() source_count!: number;
  @ApiProperty({
    type: String,
    description: 'Decimal serialized as a JSON string.',
  })
  gpa!: Prisma.Decimal;
  @ApiProperty({
    type: String,
    description: 'Decimal serialized as a JSON string.',
  })
  total_credits!: Prisma.Decimal;
  @ApiProperty({
    type: String,
    description: 'Decimal serialized as a JSON string.',
  })
  total_grade_points!: Prisma.Decimal;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  supersedes!: string | null;
}
