import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * FR-011 / FR-012 response shapes for the re-pointed /staff/leave routes.
 * Ordinary managers and payroll receive category and dates only: the
 * leave-type code and the requester's reason are present for SELF only, and
 * no URL or evidence field exists on any list or request view.
 */
export class WorkLeaveLeaveRequestViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  staff_id!: string;

  @ApiProperty({
    example: 'ANNUAL',
    description: 'Category only; LEGACY for migrated rows',
  })
  category!: string;

  @ApiProperty({ example: '2026-03-02', format: 'date' })
  start_date!: string;

  @ApiProperty({ example: '2026-03-04', format: 'date' })
  end_date!: string;

  @ApiProperty({
    enum: [
      'REQUESTED',
      'APPROVED',
      'PARTLY_APPROVED',
      'REJECTED',
      'CANCELLED',
      'APPEALED',
    ],
  })
  state!: string;

  @ApiProperty({ example: '3.00', description: 'Exact decimal days' })
  days!: string;

  @ApiPropertyOptional({
    example: 'ANNUAL',
    description: 'Present for the requester (SELF) only',
  })
  leave_type_code?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Present for the requester (SELF) only',
  })
  reason?: string | null;
}

export class WorkLeaveLeaveRequestPageDto {
  @ApiProperty({ type: [WorkLeaveLeaveRequestViewDto] })
  items!: WorkLeaveLeaveRequestViewDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Opaque keyset cursor; null on the last page',
  })
  next_cursor!: string | null;
}

export class WorkLeaveLeaveDecisionViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  leave_request_id!: string;

  @ApiProperty()
  request_version!: number;

  @ApiProperty({ enum: ['APPROVED', 'PARTLY_APPROVED', 'REJECTED'] })
  outcome!: string;

  @ApiProperty({ example: '1.50' })
  approved_days!: string;

  @ApiProperty({ maxLength: 500 })
  reason!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  appeal_of_id!: string | null;

  @ApiProperty({ format: 'date-time' })
  decided_at!: string;
}

export class WorkLeaveLeaveBalanceEntryDto {
  @ApiProperty({ example: 'ANNUAL' })
  leave_type_code!: string;

  @ApiProperty({
    example: '12.50',
    description: 'Exact SUM of the append-only ledger',
  })
  days!: string;

  @ApiProperty({
    description:
      'false when the type carries a migrated LEGACY_OPENING entry (not confirmed by policy)',
  })
  confirmed_by_policy!: boolean;
}

export class WorkLeaveLeaveBalanceViewDto {
  @ApiProperty({ format: 'uuid' })
  staff_id!: string;

  @ApiProperty({ type: [WorkLeaveLeaveBalanceEntryDto] })
  balances!: WorkLeaveLeaveBalanceEntryDto[];
}
