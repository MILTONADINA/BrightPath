import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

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
