import { ApiProperty } from '@nestjs/swagger';
import {
  AccommodationPageMetaDto,
  HostelViewDto,
} from './tertiary-accommodation-response.dto';

export class HostelPageDto {
  @ApiProperty({ type: [HostelViewDto] }) data!: HostelViewDto[];
  @ApiProperty({ type: AccommodationPageMetaDto })
  meta!: AccommodationPageMetaDto;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class AllocationSemesterDto {
  @ApiProperty() id!: string;
  @ApiProperty() semester_name!: string;
  @ApiProperty({ format: 'date' }) start_date!: string;
  @ApiProperty({ format: 'date' }) end_date!: string;
}

export class AllocationLearnerDto {
  @ApiProperty() student_program_enrollment_id!: string;
  @ApiProperty() registration_number!: string;
  @ApiProperty() learner_name!: string;
}

/** The pickers of one hostel's allocation form. */
export class AllocationOptionsDto {
  @ApiProperty({
    type: [AllocationSemesterDto],
    description: 'The 50 newest semesters',
  })
  semesters!: AllocationSemesterDto[];
  @ApiProperty({ type: [AllocationLearnerDto] }) data!: AllocationLearnerDto[];
  @ApiProperty({ type: AccommodationPageMetaDto })
  meta!: AccommodationPageMetaDto;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
