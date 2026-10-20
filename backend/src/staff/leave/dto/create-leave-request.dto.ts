import {
  IsString,
  IsUUID,
  IsEnum,
  IsDateString,
  IsInt,
  IsOptional,
  Min,
  Max,
  MaxLength,
  MinLength,
  Matches,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  ApiHideProperty,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import { NotUrl } from '../../dto/work-and-leave.dto';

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
  PARTIALLY_APPROVED = 'partially_approved',
  REJECTED = 'rejected',
  CANCELLED = 'cancelled',
}

export class LeaveEvidenceDto {
  @ApiProperty({
    enum: [
      'HEALTH',
      'PREGNANCY',
      'DISABILITY',
      'FAMILY',
      'BEREAVEMENT',
      'OTHER',
    ],
  })
  @IsEnum([
    'HEALTH',
    'PREGNANCY',
    'DISABILITY',
    'FAMILY',
    'BEREAVEMENT',
    'OTHER',
  ])
  category!: string;

  @ApiProperty({
    description: 'Typed reference such as a paper form number (never a URL)',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  @NotUrl()
  reference!: string;
}

export class CreateLeaveRequestDto {
  /**
   * Server-stamped, never part of the published request: the service sets the
   * tenant from the verified principal AFTER validation, overwriting anything
   * the body carried. Hidden from OpenAPI so clients are not told to send it.
   */
  @ApiHideProperty()
  @IsOptional()
  @IsUUID()
  tenant_id!: string;

  /**
   * Server-stamped like tenant_id: the caller's own staff PK, resolved from the
   * verified JWT subject after validation (self-service, @SkipRoles).
   */
  @ApiHideProperty()
  @IsOptional()
  @IsUUID()
  staff_id!: string;

  @ApiProperty({
    description:
      'Leave type code. The employer policy in force defines the valid codes; ' +
      'the legacy codes remain accepted for balances carried over from before.',
    example: LeaveType.ANNUAL,
    maxLength: 50,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  leave_type!: string;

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
    minLength: 1,
    maxLength: 2000,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  reason!: string;

  @ApiPropertyOptional({
    description:
      'Exact days requested, e.g. "2.50". Only part days where the effective ' +
      'policy allows them; otherwise derived from the dates',
    example: '2.50',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,4}(\.\d{1,2})?$/)
  requested_days?: string;

  @ApiPropertyOptional({
    description:
      'Reason category shown to managers instead of the free-text reason',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  reason_category?: string;

  @ApiPropertyOptional({
    description:
      'Confidential evidence: a category plus a typed reference (never a URL)',
    type: LeaveEvidenceDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => LeaveEvidenceDto)
  evidence?: LeaveEvidenceDto;

  @ApiPropertyOptional({
    description: 'Manager who will decide this request (same school)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  designated_decider_user_id?: string;

  @ApiProperty({
    description:
      'Client intent id: a retry of the same intent returns the committed request',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}
