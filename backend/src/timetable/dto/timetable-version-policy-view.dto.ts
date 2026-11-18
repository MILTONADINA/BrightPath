import { ApiProperty } from '@nestjs/swagger';
import {
  TIMETABLE_ALLOCATION_MODELS,
  TIMETABLE_COLLISION_RULES,
  TIMETABLE_MAX_SLOTS_PER_REQUEST,
  TIMETABLE_MAX_SLOTS_PER_VERSION,
} from './timetable-version.dto';

/** One stored timetable policy version (append-only, LB-07). */
export class TimetableVersionPolicyViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ minimum: 1 })
  version_no!: number;

  @ApiProperty({ enum: TIMETABLE_ALLOCATION_MODELS })
  allocation_model!: string;

  @ApiProperty({ enum: TIMETABLE_COLLISION_RULES })
  collision_rule!: string;

  @ApiProperty({ minimum: 0, maximum: 240 })
  margin_before_min!: number;

  @ApiProperty({ minimum: 0, maximum: 240 })
  margin_after_min!: number;

  @ApiProperty({ minimum: 0, maximum: 43200 })
  notice_minutes!: number;

  @ApiProperty({ minimum: 1, maximum: 525600 })
  custody_minutes!: number;

  @ApiProperty({ minimum: 1 })
  accommodation_version!: number;

  @ApiProperty({ minimum: 1, maximum: TIMETABLE_MAX_SLOTS_PER_VERSION })
  max_slots_per_version!: number;

  @ApiProperty({ minimum: 1, maximum: TIMETABLE_MAX_SLOTS_PER_REQUEST })
  max_slots_per_request!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: Date;
}
