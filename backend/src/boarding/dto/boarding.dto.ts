import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsDateString,
  IsBoolean,
  IsInt,
  IsUUID,
  IsIn,
  MaxLength,
  IsNotEmpty,
  Min,
  Max,
} from 'class-validator';
import { IsExactMoney } from '../../common/exact-money.decorator';
import { IsFamilyLabel } from '../../common/ux/family-label.decorator';

// ============ DORMITORIES ============

// INV-CONTRACT-007 / INV-VERIFY-013: occupancy/floor/meal counters below write
// PostgreSQL INTEGER (int4). Explicit domain caps turn overflow into DTO 400s.

export class CreateDormitoryDto {
  // organization_id is a NOT-NULL FK. When omitted, the controller resolves it
  // from the caller's route-authorizing role rows; when supplied, the guard and
  // service both prove that the same capability covers the named organization.
  @ApiPropertyOptional({ description: 'Organization ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiProperty({
    description: 'Dormitory name',
    example: 'Eagle Hall',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ description: 'Dormitory code', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  code?: string;

  @ApiPropertyOptional({
    description: 'Dormitory description',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Gender restriction',
    example: 'male',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  gender_restriction?: string;

  @ApiProperty({ description: 'Total capacity', example: 100 })
  @IsInt()
  @Min(1)
  @Max(100_000)
  capacity!: number;

  @ApiPropertyOptional({ description: 'Current occupancy count', default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  current_occupancy?: number;

  @ApiPropertyOptional({ description: 'Warden staff ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  warden_id?: string;

  @ApiPropertyOptional({
    description: 'Assistant warden staff ID',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  assistant_warden_id?: string;

  @ApiPropertyOptional({ description: 'Building number', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  building_number?: string;

  @ApiPropertyOptional({ description: 'Number of floors' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  floor_count?: number;

  @ApiPropertyOptional({
    description: 'Whether the dormitory is active',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class UpdateDormitoryDto {
  @ApiPropertyOptional({ description: 'Dormitory name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: 'Dormitory code', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  code?: string;

  @ApiPropertyOptional({
    description: 'Dormitory description',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: 'Gender restriction', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  gender_restriction?: string;

  @ApiPropertyOptional({ description: 'Total capacity' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  capacity?: number;

  @ApiPropertyOptional({ description: 'Current occupancy count' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  current_occupancy?: number;

  @ApiPropertyOptional({ description: 'Warden staff ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  warden_id?: string;

  @ApiPropertyOptional({
    description: 'Assistant warden staff ID',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  assistant_warden_id?: string;

  @ApiPropertyOptional({ description: 'Building number', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  building_number?: string;

  @ApiPropertyOptional({ description: 'Number of floors' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  floor_count?: number;

  @ApiPropertyOptional({ description: 'Whether the dormitory is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

// ============ ROOMS ============

export class CreateRoomDto {
  @ApiProperty({ description: 'Dormitory ID', format: 'uuid' })
  @IsUUID()
  dormitory_id!: string;

  @ApiProperty({ description: 'Room number', example: 'A101', maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  room_number!: string;

  @ApiPropertyOptional({
    description: 'Room type',
    example: 'single',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  room_type?: string;

  @ApiPropertyOptional({ description: 'Floor number' })
  @IsOptional()
  @IsInt()
  @Min(-5)
  @Max(200)
  floor_number?: number;

  @ApiProperty({ description: 'Room capacity', example: 4 })
  @IsInt()
  @Min(1)
  // Cap so an out-of-int4-range value 400s instead of overflowing the column.
  @Max(100_000)
  capacity!: number;

  @ApiPropertyOptional({ description: 'Current occupancy', default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  current_occupancy?: number;

  @ApiPropertyOptional({ description: 'Has attached bathroom', default: false })
  @IsOptional()
  @IsBoolean()
  has_bathroom?: boolean;

  @ApiPropertyOptional({
    description: 'Is wheelchair accessible',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  is_accessible?: boolean;

  @ApiPropertyOptional({
    description: 'Room condition',
    example: 'good',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  condition?: string;

  @ApiPropertyOptional({
    description: 'Whether the room is active',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class UpdateRoomDto {
  @ApiPropertyOptional({ description: 'Room number', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  room_number?: string;

  @ApiPropertyOptional({ description: 'Room type', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  room_type?: string;

  @ApiPropertyOptional({ description: 'Floor number' })
  @IsOptional()
  @IsInt()
  @Min(-5)
  @Max(200)
  floor_number?: number;

  @ApiPropertyOptional({ description: 'Room capacity' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  capacity?: number;

  @ApiPropertyOptional({ description: 'Current occupancy' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  current_occupancy?: number;

  @ApiPropertyOptional({ description: 'Has attached bathroom' })
  @IsOptional()
  @IsBoolean()
  has_bathroom?: boolean;

  @ApiPropertyOptional({ description: 'Is wheelchair accessible' })
  @IsOptional()
  @IsBoolean()
  is_accessible?: boolean;

  @ApiPropertyOptional({ description: 'Room condition', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  condition?: string;

  @ApiPropertyOptional({ description: 'Whether the room is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

// ============ BED ALLOCATIONS ============

export class AllocateBedDto {
  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ description: 'Room ID', format: 'uuid' })
  @IsUUID()
  roomId!: string;

  @ApiProperty({
    description: 'Bed number/label',
    example: 'B2',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  bedNumber!: string;

  @ApiProperty({
    description: 'Start date of allocation',
    example: '2026-01-15',
  })
  @IsDateString()
  startDate!: string;

  @ApiProperty({
    description:
      'Short reason for this placement (not welfare or health detail)',
    maxLength: 500,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  placementReason!: string;

  @ApiPropertyOptional({
    description:
      'Safeguarding or inclusive review note, required when the school policy asks for one',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  safeguardingReviewNote?: string;

  @ApiProperty({
    description:
      'Client intent id: one placement effect per intent (FR-012); a replay returns it',
    format: 'uuid',
  })
  @IsUUID()
  intentId!: string;
}

export class EndAllocationDto {
  @ApiProperty({ description: 'End date of allocation', example: '2026-06-30' })
  @IsDateString()
  endDate!: string;
}

export const ALLOCATION_STATUS_TARGETS = ['active', 'rejected'] as const;
export type AllocationStatusTarget = (typeof ALLOCATION_STATUS_TARGETS)[number];

export class UpdateAllocationStatusDto {
  @ApiProperty({
    description: 'Target allocation status',
    enum: ALLOCATION_STATUS_TARGETS,
    example: 'active',
  })
  @IsIn(ALLOCATION_STATUS_TARGETS)
  status!: AllocationStatusTarget;
}

// ============ EXEAT REQUESTS ============

export class CreateExeatRequestDto {
  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    description: 'Leave start date/time',
    example: '2026-03-25T08:00:00Z',
  })
  @IsDateString()
  leave_start!: string;

  @ApiProperty({
    description: 'Leave end date/time',
    example: '2026-03-27T18:00:00Z',
  })
  @IsDateString()
  leave_end!: string;

  @ApiProperty({ description: 'Reason for leave request', maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;

  @ApiPropertyOptional({ description: 'Destination', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  destination?: string;

  @ApiPropertyOptional({
    description: 'Guardian contact information',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  guardian_contact?: string;

  @ApiPropertyOptional({ description: 'Name of pickup person', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  pickup_person_name?: string;

  @ApiPropertyOptional({
    description: 'Relationship of pickup person',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsFamilyLabel()
  pickup_person_relationship?: string;

  @ApiPropertyOptional({
    description: 'Phone number of pickup person',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  pickup_person_phone?: string;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class RejectExeatDto {
  @ApiProperty({ description: 'Reason for rejection', maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;
}

// ============ MESS BILLS ============

export class CreateMessBillDto {
  @ApiProperty({ description: 'Hostel allocation ID', format: 'uuid' })
  @IsUUID()
  hostel_allocation_id!: string;

  @ApiProperty({
    description: 'Billing period start date',
    example: '2026-01-01',
  })
  @IsDateString()
  billing_period_start!: string;

  @ApiProperty({
    description: 'Billing period end date',
    example: '2026-03-31',
  })
  @IsDateString()
  billing_period_end!: string;

  @ApiPropertyOptional({
    description: 'Meal plan type',
    example: 'full',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  meal_plan_type?: string;

  @ApiProperty({
    description: 'Exact decimal total bill amount',
    example: '15000.00',
    type: String,
  })
  @IsExactMoney({ min: '0', max: '10000000' })
  total_amount!: string;

  @ApiPropertyOptional({
    description: 'Exact decimal amount already paid',
    default: '0.00',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  amount_paid?: string;

  @ApiPropertyOptional({ description: 'Number of meals consumed', default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  meals_consumed?: number;

  @ApiPropertyOptional({ description: 'Payment due date' })
  @IsOptional()
  @IsDateString()
  due_date?: string;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class UpdateMessBillDto {
  @ApiPropertyOptional({ description: 'Meal plan type', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  meal_plan_type?: string;

  @ApiPropertyOptional({
    description: 'Exact decimal total bill amount',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  total_amount?: string;

  @ApiPropertyOptional({
    description: 'Exact decimal amount already paid',
    type: String,
  })
  @IsOptional()
  @IsExactMoney({ min: '0', max: '10000000' })
  amount_paid?: string;

  @ApiPropertyOptional({ description: 'Number of meals consumed' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100_000)
  meals_consumed?: number;

  @ApiPropertyOptional({ description: 'Payment due date' })
  @IsOptional()
  @IsDateString()
  due_date?: string;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

/** Reason recorded with a custody review or an appeal of a leave request. */
export class ExeatReasonDto {
  @ApiProperty({
    description: 'Reason for the review or appeal',
    maxLength: 1000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;
}

/** Observed departure of a learner on an approved leave (BP-BOARDING-DEPART-001). */
export class RecordDepartureDto {
  @ApiProperty({
    description: 'Client-generated idempotency key for this departure',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'The approved leave this departure belongs to',
    format: 'uuid',
  })
  @IsUUID()
  leave_id!: string;

  @ApiProperty({
    description: 'Observed departure time (ISO 8601)',
    example: '2026-03-25T08:05:00Z',
  })
  @IsDateString()
  departed_at!: string;

  @ApiProperty({
    description: 'Name of the person who received the learner',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  recipient_name!: string;

  @ApiProperty({
    description: 'Relationship of the recipient to the learner',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  recipient_relationship!: string;
}

/** Observed arrival of a learner back from leave (BP-BOARDING-RETURN-001). */
export class RecordReturnDto {
  @ApiProperty({
    description: 'Client-generated idempotency key for this return',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'The departed leave this return closes',
    format: 'uuid',
  })
  @IsUUID()
  leave_id!: string;

  @ApiProperty({
    description:
      'Observed arrival time (ISO 8601), not the expected return time',
    example: '2026-03-27T17:40:00Z',
  })
  @IsDateString()
  arrived_at!: string;
}

/** A school's placement policy version (BP-BOARDING-PLACE-001). */
export class ConfigurePlacementPolicyDto {
  @ApiProperty({
    description: 'School (organization) the policy applies to',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Client-generated idempotency key',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Placements require an inclusive-placement review note',
  })
  @IsBoolean()
  inclusive_placement_review!: boolean;

  @ApiProperty({ description: 'Placements require a safeguarding review note' })
  @IsBoolean()
  safeguarding_review_required!: boolean;
}
