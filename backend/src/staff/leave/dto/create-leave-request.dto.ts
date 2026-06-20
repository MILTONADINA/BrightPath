import {
  IsString,
  IsUUID,
  IsEnum,
  IsDateString,
  IsInt,
  IsOptional,
  IsUrl,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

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
  @ApiPropertyOptional({
    description:
      'Tenant UUID — server-authoritative. The controller stamps this from ' +
      'the verified caller identity AFTER validation, so the client never ' +
      'sends it. @IsOptional() lets the body validate without it; the type ' +
      'stays definite because the controller guarantees it is set before the ' +
      'service runs.',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsOptional()
  @IsUUID()
  tenant_id!: string;

  @ApiPropertyOptional({
    description:
      'Staff member UUID — server-authoritative. The create endpoint is ' +
      "self-service (@SkipRoles), so the controller resolves the caller's own " +
      'staff PK from the verified JWT subject and stamps this AFTER validation; ' +
      'the client never sends it. @IsOptional() lets the body validate without ' +
      'it while the type stays definite because the controller guarantees it is ' +
      'set before the service runs.',
    example: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  })
  @IsOptional()
  @IsUUID()
  staff_id!: string;

  @ApiProperty({
    description: 'Type of leave',
    enum: LeaveType,
    example: LeaveType.ANNUAL,
  })
  @IsEnum(LeaveType)
  leave_type!: LeaveType;

  @ApiProperty({
    description: 'Start date of leave (ISO 8601)',
    example: '2025-06-01',
  })
  @IsDateString()
  start_date!: string;

  @ApiProperty({
    description: 'End date of leave (ISO 8601)',
    example: '2025-06-10',
  })
  @IsDateString()
  end_date!: string;

  @ApiProperty({
    description: 'Total number of leave days',
    example: 10,
    minimum: 1,
    maximum: 366,
  })
  @IsInt()
  @Min(1)
  @Max(366)
  total_days!: number;

  @ApiProperty({
    description: 'Reason for leave request',
    example: 'Family vacation',
    maxLength: 2000,
  })
  @IsString()
  @MaxLength(2000)
  reason!: string;

  @ApiPropertyOptional({
    description: 'URL of supporting document',
    example: 'https://storage.example.com/docs/medical-cert.pdf',
    maxLength: 2048,
  })
  @IsOptional()
  @IsUrl()
  @MaxLength(2048)
  attachment_url?: string;
}
