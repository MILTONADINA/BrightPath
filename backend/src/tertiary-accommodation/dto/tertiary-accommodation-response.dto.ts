import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class HostelViewDto {
  @ApiPropertyOptional({ description: 'Of a draft; sent with approval' })
  version?: number;
  @ApiProperty() id!: string;
  @ApiProperty() organization_id!: string;
  @ApiProperty() hostel_code!: string;
  @ApiProperty() hostel_name!: string;
  @ApiProperty({ type: String, nullable: true }) hostel_type!: string | null;
  @ApiProperty({ type: String, nullable: true }) location!: string | null;
  @ApiProperty() mess_attached!: boolean;
  @ApiProperty() is_active!: boolean;
  @ApiProperty() total_rooms!: number;
  @ApiProperty() total_capacity!: number;
  @ApiPropertyOptional()
  awaiting_approval?: boolean;
}

export class HostelRoomViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() hostel_id!: string;
  @ApiProperty() room_number!: string;
  @ApiProperty() capacity!: number;
  @ApiProperty({ type: Number, nullable: true }) floor!: number | null;
  @ApiProperty({ type: String, nullable: true }) block!: string | null;
  @ApiProperty({ type: String, nullable: true }) room_type!: string | null;
  @ApiProperty() is_available!: boolean;
}

export class AccommodationPageMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class HostelRoomPageDto {
  @ApiProperty({ type: [HostelRoomViewDto] }) data!: HostelRoomViewDto[];
  @ApiProperty({ type: AccommodationPageMetaDto })
  meta!: AccommodationPageMetaDto;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

/** No money and no `special_requirements` (feature 06 FR-016, FR-018). */
export class HostelAllocationViewDto {
  @ApiPropertyOptional({ description: 'Of a draft; sent with approval' })
  version?: number;
  @ApiProperty() id!: string;
  @ApiProperty() hostel_id!: string;
  @ApiProperty() room_id!: string;
  @ApiProperty({ type: String, nullable: true }) bed_number!: string | null;
  @ApiProperty({ type: String, nullable: true }) semester_id!: string | null;
  @ApiProperty() student_program_enrollment_id!: string;
  @ApiProperty({ type: String, nullable: true }) status!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date' })
  check_in_date!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date' })
  check_out_date!: string | null;
  @ApiPropertyOptional()
  awaiting_approval?: boolean;
  @ApiPropertyOptional()
  stay_starts_on?: string;
  @ApiPropertyOptional()
  stay_ends_on?: string;
  @ApiPropertyOptional()
  learner_name?: string;
  @ApiPropertyOptional()
  hostel_name?: string;
  @ApiPropertyOptional()
  room_number?: string;
}

export class HostelAllocationPageDto {
  @ApiProperty({ type: [HostelAllocationViewDto] })
  data!: HostelAllocationViewDto[];
  @ApiProperty({ type: AccommodationPageMetaDto })
  meta!: AccommodationPageMetaDto;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class HostelPageDto {
  @ApiProperty({ type: [HostelViewDto] }) data!: HostelViewDto[];
  @ApiProperty({ type: AccommodationPageMetaDto })
  meta!: AccommodationPageMetaDto;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class AccommodationChargeViewDto {
  @ApiProperty() allocation_id!: string;
  @ApiProperty() invoice_id!: string;
  @ApiProperty() invoice_number!: string;
  @ApiProperty() fee_policy_version_id!: string;
  @ApiProperty() currency!: string;
  @ApiProperty({ description: 'Exact decimal string' }) total_amount!: string;
  @ApiProperty({ format: 'date' }) due_date!: string;
  @ApiProperty() status!: string;
}

export class HousingChoiceDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  label!: string;
}

export class HousingLearnerChoiceDto extends HousingChoiceDto {
  @ApiProperty()
  school_id!: string;
}

export class HousingOptionsDto {
  @ApiProperty({ type: [HousingChoiceDto] })
  @Type(() => HousingChoiceDto)
  schools!: HousingChoiceDto[];

  @ApiProperty({ type: [HousingLearnerChoiceDto] })
  @Type(() => HousingLearnerChoiceDto)
  learners!: HousingLearnerChoiceDto[];

  @ApiProperty()
  can_draft!: boolean;

  @ApiProperty()
  can_approve!: boolean;
}
