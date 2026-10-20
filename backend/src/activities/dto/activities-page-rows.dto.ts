import { ApiProperty } from '@nestjs/swagger';

/** Row shapes of the activities keyset pages, as serialized on the wire. */

class ActivityCountDto {
  @ApiProperty() activity_participation!: number;
  @ApiProperty() activity_sessions!: number;
}

class ActivityBaseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() activity_name!: string;
  @ApiProperty() activity_type!: string;
  @ApiProperty({ nullable: true, type: String }) description!: string | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  coordinator_id!: string | null;
  @ApiProperty({ nullable: true, type: String })
  meeting_schedule!: string | null;
  @ApiProperty({ nullable: true, type: String }) location!: string | null;
  @ApiProperty({ nullable: true, type: Number }) max_members!: number | null;
  @ApiProperty({ nullable: true, type: Number })
  current_members_count!: number | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  academic_year_id!: string | null;
  @ApiProperty({ nullable: true, type: String }) status!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
}

export class ActivityRowDto extends ActivityBaseDto {
  @ApiProperty({ type: ActivityCountDto }) _count!: ActivityCountDto;
}

class ParticipantProfileDto {
  @ApiProperty({ nullable: true, type: String }) full_name!: string | null;
}

class ParticipantStudentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() first_name!: string;
  @ApiProperty() last_name!: string;
  @ApiProperty({ nullable: true, type: String })
  admission_number!: string | null;
  @ApiProperty({ type: ParticipantProfileDto, nullable: true })
  profiles!: ParticipantProfileDto | null;
}

export class ParticipationRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) activity_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty({ nullable: true, type: String }) role!: string | null;
  @ApiProperty({ nullable: true, type: String }) status!: string | null;
  @ApiProperty({ format: 'date-time' }) joined_date!: string;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  left_date!: string | null;
  @ApiProperty({ type: ParticipantStudentDto })
  students!: ParticipantStudentDto;
}

class SessionAttendeeRowDto {
  @ApiProperty({ format: 'uuid' }) studentId!: string;
  @ApiProperty() present!: boolean;
}

export class SessionRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) activity_id!: string;
  @ApiProperty({ format: 'date' }) session_date!: string;
  @ApiProperty({ nullable: true, type: String, example: '14:00' })
  session_time!: string | null;
  @ApiProperty({ nullable: true, type: String, example: '14:00' })
  start_time!: string | null;
  @ApiProperty({ nullable: true, type: String, example: '15:30' })
  end_time!: string | null;
  @ApiProperty({ nullable: true, type: Number })
  duration_minutes!: number | null;
  @ApiProperty({ nullable: true, type: String }) location!: string | null;
  @ApiProperty({ nullable: true, type: String }) description!: string | null;
  @ApiProperty({ nullable: true, type: String }) notes!: string | null;
  @ApiProperty({ nullable: true, type: String }) outcome!: string | null;
  @ApiProperty() status!: string;
  @ApiProperty({ nullable: true, type: String })
  cancellation_reason!: string | null;
  @ApiProperty({ nullable: true, type: Boolean })
  attendance_taken!: boolean | null;
  @ApiProperty({ nullable: true, type: Number })
  attendance_present_count!: number | null;
  @ApiProperty({ nullable: true, type: Number })
  attendance_total_count!: number | null;
  @ApiProperty({ type: [SessionAttendeeRowDto] })
  attendees!: SessionAttendeeRowDto[];
  @ApiProperty({
    type: ActivityBaseDto,
    description: 'The activity row (without counts)',
  })
  extra_curricular_activities!: ActivityBaseDto;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  created_at!: string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  updated_at!: string | null;
}
