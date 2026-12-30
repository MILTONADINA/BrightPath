import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Feature 33 (FR-007, FR-013) minimised legacy visitor-log view returned by
 * GET /security/visitors and GET /security/visitors/current. The identity keys
 * are present only when the school's entry procedure names the field.
 */
export class SecurityOpsLegacyVisitorLogDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ description: 'Visitor name' })
  visitor_name!: string;

  @ApiProperty({ description: 'Purpose of the visit' })
  purpose!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Person or office visited',
  })
  visiting!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  check_in_time!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  check_out_time!: Date | null;

  @ApiProperty({
    enum: ['checked_in', 'checked_out'],
    description: 'Legacy status',
  })
  status!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: Date;

  @ApiProperty({
    enum: [false],
    description:
      'Always false: an entry records a staff procedure, never a clearance (FR-014)',
  })
  cleared!: false;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Present only when the entry procedure names id_document_number',
  })
  id_type?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Present only when the entry procedure names id_document_number',
  })
  id_number?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Present only when the entry procedure names phone',
  })
  visitor_phone?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Present only when the entry procedure names email',
  })
  visitor_email?: string | null;
}
