import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Wire shape of one grade_revisions row (append-only correction/withdrawal
 * history). Decimal(6,2) serializes as a JSON string; timestamps as ISO strings.
 */
export class GradeRevisionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  organization_id!: string | null;
  @ApiProperty({ format: 'uuid' }) grade_id!: string;
  @ApiProperty({ enum: ['CORRECT', 'WITHDRAW'] }) action!: string;
  @ApiProperty({ enum: ['PENDING', 'APPROVED', 'REJECTED'] }) status!: string;
  @ApiProperty({
    type: String,
    description: 'Decimal(6,2) serialized as a JSON string.',
  })
  prior_marks_obtained!: string;
  @ApiProperty() prior_max_marks!: number;
  @ApiPropertyOptional({ nullable: true, type: String })
  prior_letter_grade!: string | null;
  @ApiPropertyOptional({ nullable: true, type: String })
  prior_remarks!: string | null;
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Decimal(6,2) serialized as a JSON string.',
  })
  new_marks_obtained!: string | null;
  @ApiPropertyOptional({ nullable: true, type: Number })
  new_max_marks!: number | null;
  @ApiPropertyOptional({ nullable: true, type: String })
  new_letter_grade!: string | null;
  @ApiPropertyOptional({ nullable: true, type: String })
  new_remarks!: string | null;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) client_key!: string;
  @ApiProperty({ format: 'uuid' }) requested_by!: string;
  @ApiProperty({ format: 'date-time' }) requested_at!: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  decided_by!: string | null;
  @ApiPropertyOptional({ format: 'date-time', nullable: true, type: String })
  decided_at!: string | null;
}
