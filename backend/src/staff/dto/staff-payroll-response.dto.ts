import { ApiProperty } from '@nestjs/swagger';

const PAYROLL_INSTRUCTION_STATES = [
  'INSTRUCTED',
  'INDETERMINATE',
  'ACCEPTED',
  'SETTLED',
  'RETURNED',
  'UNRESOLVED',
] as const;

const PAYROLL_RUN_STATUSES = [
  'DRAFT',
  'FROZEN',
  'CALCULATED',
  'APPROVED',
  'EXPORTED',
  'CLOSED',
] as const;

/** Per-currency totals; instructed, accepted and settled stay distinct (FR-030). */
export class StaffPayrollCurrencyTotalDto {
  @ApiProperty() currency!: string;
  @ApiProperty({ description: 'Exact decimal string' }) instructed!: string;
  @ApiProperty({ description: 'Exact decimal string' }) accepted!: string;
  @ApiProperty({ description: 'Exact decimal string' }) settled!: string;
}

export class StaffPayrollUnresolvedAmountDto {
  @ApiProperty() currency!: string;
  @ApiProperty({ description: 'Exact decimal string' }) amount!: string;
}

export class StaffPayrollInstructionStateDto {
  @ApiProperty() employeeId!: string;
  @ApiProperty({ enum: PAYROLL_INSTRUCTION_STATES })
  state!: (typeof PAYROLL_INSTRUCTION_STATES)[number];
  @ApiProperty({ description: 'Exact decimal string' }) amount!: string;
  @ApiProperty() currency!: string;
}

/** POST .../payment-batches/acceptance and GET .../payment-summary. */
export class StaffPayrollPaymentSummaryResponseDto {
  @ApiProperty({ type: [StaffPayrollCurrencyTotalDto] })
  currencies!: StaffPayrollCurrencyTotalDto[];
  @ApiProperty({ type: [StaffPayrollUnresolvedAmountDto] })
  unresolved!: StaffPayrollUnresolvedAmountDto[];
  @ApiProperty({ type: [StaffPayrollInstructionStateDto] })
  instructions!: StaffPayrollInstructionStateDto[];
}

export class StaffPayrollApprovalRecordDto {
  @ApiProperty() runId!: string;
  @ApiProperty() runVersion!: number;
  @ApiProperty() approverId!: string;
  @ApiProperty() cohortDigest!: string;
  @ApiProperty() calculationDigest!: string;
  @ApiProperty({ format: 'date-time' }) approvedAt!: string;
  @ApiProperty({ enum: ['APPROVED', 'INVALIDATED'] })
  status!: 'APPROVED' | 'INVALIDATED';
  @ApiProperty({ type: String, enum: ['SOURCE_CHANGED'], nullable: true })
  invalidatedReason!: 'SOURCE_CHANGED' | null;
}

/** POST .../approvals: the approval and whether it replayed an earlier one. */
export class StaffPayrollApprovalResponseDto {
  @ApiProperty({ type: StaffPayrollApprovalRecordDto })
  approval!: StaffPayrollApprovalRecordDto;
  @ApiProperty() replay!: boolean;
}

/** POST .../instructions. */
export class StaffPayrollInstructionsCreatedResponseDto {
  @ApiProperty({ description: 'Instructions created by this intent' })
  created!: number;
  @ApiProperty({ description: 'Instructions held by the run' })
  instructions!: number;
}

export class StaffPayrollSourceChangeDiffDto {
  @ApiProperty() changed!: boolean;
  @ApiProperty({ type: [String] }) added!: string[];
  @ApiProperty({ type: [String] }) removed!: string[];
  @ApiProperty({ type: [String] }) modified!: string[];
}

export class StaffPayrollRunSummaryDto {
  @ApiProperty() runId!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: PAYROLL_RUN_STATUSES })
  status!: (typeof PAYROLL_RUN_STATUSES)[number];
  @ApiProperty() cohortDigest!: string;
  @ApiProperty({ type: String, nullable: true })
  calculationDigest!: string | null;
  @ApiProperty() memberCount!: number;
}

/**
 * POST .../source-changes: unchanged sources are a no-op (supersededRunId and
 * run null); a change closes the run and returns its linked successor.
 */
export class StaffPayrollSourceChangeResponseDto {
  @ApiProperty() changed!: boolean;
  @ApiProperty({ type: StaffPayrollSourceChangeDiffDto })
  change!: StaffPayrollSourceChangeDiffDto;
  @ApiProperty() invalidatedApprovals!: number;
  @ApiProperty({ type: String, nullable: true })
  supersededRunId!: string | null;
  @ApiProperty({ type: StaffPayrollRunSummaryDto, nullable: true })
  run!: StaffPayrollRunSummaryDto | null;
}
