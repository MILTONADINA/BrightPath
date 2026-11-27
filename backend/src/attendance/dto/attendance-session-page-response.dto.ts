import { ApiProperty } from '@nestjs/swagger';

class AttendanceSessionRefDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

class AttendanceSessionMarkerDto {
  @ApiProperty({ type: String, nullable: true }) full_name!: string | null;
}

class AttendanceSessionStatusDto {
  @ApiProperty() status!: string;
}

/** One attendance register as the directory shows it. */
export class AttendanceSessionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'date-time' }) date!: string;
  @ApiProperty({ type: String, nullable: true }) session_type!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: AttendanceSessionRefDto, nullable: true })
  class_sections!: AttendanceSessionRefDto | null;
  @ApiProperty({ type: AttendanceSessionRefDto, nullable: true })
  courses!: AttendanceSessionRefDto | null;
  @ApiProperty({ type: AttendanceSessionMarkerDto, nullable: true })
  profiles!: AttendanceSessionMarkerDto | null;
  @ApiProperty({ type: [AttendanceSessionStatusDto] })
  attendance_records!: AttendanceSessionStatusDto[];
}

export class AttendanceSessionPageMetaDto {
  @ApiProperty({ type: Number }) total!: number;
  @ApiProperty({ type: Number }) limit!: number;
  @ApiProperty({ type: Boolean }) hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

/** The 200 of `GET /attendance/sessions`: one bounded page plus its meta. */
export class AttendanceSessionPageDto {
  @ApiProperty({ type: [AttendanceSessionViewDto] })
  data!: AttendanceSessionViewDto[];
  @ApiProperty({ type: AttendanceSessionPageMetaDto })
  meta!: AttendanceSessionPageMetaDto;
}
