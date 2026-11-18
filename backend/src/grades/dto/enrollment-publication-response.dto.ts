import { ApiProperty } from '@nestjs/swagger';

/** Publication state of one student_course_enrollments row (FR-005). */
export class EnrollmentPublicationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ nullable: true, type: String }) grade!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_at!: Date | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  publish_intent_id!: string | null;
}
