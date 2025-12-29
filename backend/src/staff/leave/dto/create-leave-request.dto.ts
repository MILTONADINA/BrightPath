import {
  IsString,
  IsUUID,
  IsEnum,
  IsDateString,
  IsNumber,
  IsOptional,
  Min,
} from 'class-validator';

export enum LeaveType {
  ANNUAL = 'annual',
  SICK = 'sick',
  MATERNITY = 'maternity',
  PATERNITY = 'paternity',
  BEREAVEMENT = 'bereavement',
  STUDY = 'study',
  UNPAID = 'unpaid',
  OTHER = 'other',
}

export enum LeaveStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  CANCELLED = 'cancelled',
}

export class CreateLeaveRequestDto {
  @IsUUID()
  tenant_id: string;

  @IsUUID()
  staff_id: string;

  @IsEnum(LeaveType)
  leave_type: LeaveType;

  @IsDateString()
  start_date: string;

  @IsDateString()
  end_date: string;

  @IsNumber()
  @Min(1)
  total_days: number;

  @IsString()
  reason: string;

  @IsString()
  @IsOptional()
  attachment_url?: string;
}
