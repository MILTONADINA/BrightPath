import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsUUID,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class MarkHostelAttendanceDto {
  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Attendance date', example: '2026-06-12' })
  @IsDateString()
  date!: string;

  @ApiProperty({
    description: 'Attendance status',
    enum: ['present', 'absent', 'late', 'excused'],
    example: 'present',
  })
  @IsIn(['present', 'absent', 'late', 'excused'])
  status!: 'present' | 'absent' | 'late' | 'excused';
}

/**
 * Create a warden-subsystem boarding-house allocation request
 * (boarding_house_allocations). This is house-level (boardingHouseId references
 * boarding_houses) and distinct from the dormitory bed_allocations subsystem.
 * A warden creates the request in 'pending' status; it is later transitioned to
 * 'active' (approve) or 'rejected' via PATCH /boarding/warden/allocations/:id.
 */
export class CreateBoardingAllocationDto {
  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ description: 'Boarding house ID', format: 'uuid' })
  @IsUUID()
  boardingHouseId!: string;

  @ApiPropertyOptional({ description: 'Room number label', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  roomNumber?: string;

  @ApiPropertyOptional({ description: 'Academic year ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;
}

export class UpdateBoardingAllocationStatusDto {
  @ApiProperty({
    description: 'Target status for a pending allocation request',
    enum: ['active', 'rejected'],
    example: 'active',
  })
  @IsIn(['active', 'rejected'])
  status!: 'active' | 'rejected';
}
