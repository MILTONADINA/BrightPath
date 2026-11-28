import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { StaffPayrollRunSummaryDto } from './staff-payroll-response.dto';

/**
 * Response shapes of the payroll sandbox commands and reads that had no
 * published schema (INV-CONTRACT-023). Each class mirrors the object its
 * service returns (the producing function is named on the class); the
 * per-controller `*.response-shape.spec.ts` proves the property sets match.
 * Money is always an exact decimal string.
 */

const LINE_KINDS = [
  'EARNING',
  'DEDUCTION',
  'TAX',
  'EMPLOYER_CONTRIBUTION',
  'NET',
] as const;
const PAYMENT_STATES = [
  'INSTRUCTED',
  'INDETERMINATE',
  'ACCEPTED',
  'SETTLED',
  'RETURNED',
  'UNRESOLVED',
] as const;
const EXACT = 'Exact decimal string';

/** `PayrollLine` (payroll-calculation.ts). */
export class StaffPayrollLineDto {
  @ApiProperty({ type: String }) employeeId!: string;
  @ApiProperty({ type: String, enum: LINE_KINDS }) kind!: string;
  @ApiProperty({ type: String, description: EXACT }) amount!: string;
  @ApiProperty({ type: String }) currency!: string;
  @ApiProperty({ type: String, nullable: true }) ruleId!: string | null;
  @ApiProperty({ type: String }) sourceRef!: string;
}

/** `PayrollCalculationPolicy`: the rule-set dates are echoed as supplied. */
export class StaffPayrollCalculationPolicyDto {
  @ApiProperty({ type: 'integer' }) minorUnits!: number;
  @ApiProperty({ type: String, enum: ['HALF_UP', 'HALF_EVEN'] })
  roundingMode!: string;
  @ApiProperty({ type: String }) effectiveFrom!: string;
  @ApiProperty({ type: String, nullable: true }) effectiveTo!: string | null;
}

/** `PayrollCalculationResult`. */
export class StaffPayrollCalculationResultDto {
  @ApiProperty({ type: String }) cohortDigest!: string;
  @ApiProperty({ type: 'integer', nullable: true })
  cohortVersion!: number | null;
  @ApiProperty({ type: String }) ruleSetId!: string;
  @ApiProperty({ type: String }) provenanceRef!: string;
  @ApiProperty({ type: String }) currency!: string;
  @ApiProperty({ type: StaffPayrollCalculationPolicyDto })
  policy!: StaffPayrollCalculationPolicyDto;
  @ApiProperty({ type: [StaffPayrollLineDto] }) lines!: StaffPayrollLineDto[];
  @ApiProperty({ type: String }) contentDigest!: string;
}

/** `PAYROLL_NON_EFFECTS`: a calculation approves, issues and pays nothing. */
export class StaffPayrollNonEffectsDto {
  @ApiProperty({ type: Boolean }) approved!: boolean;
  @ApiProperty({ type: Boolean }) payslipIssued!: boolean;
  @ApiProperty({ type: Boolean }) exportIssued!: boolean;
  @ApiProperty({ type: Boolean }) providerInstructed!: boolean;
  @ApiProperty({ type: Boolean }) wageSettled!: boolean;
}

/** `PayrollRunService.calculate`. */
export class StaffPayrollCalculateResponseDto {
  @ApiProperty({ type: StaffPayrollRunSummaryDto })
  run!: StaffPayrollRunSummaryDto;
  @ApiProperty({ type: StaffPayrollCalculationResultDto })
  result!: StaffPayrollCalculationResultDto;
  @ApiProperty({ type: StaffPayrollNonEffectsDto })
  effects!: StaffPayrollNonEffectsDto;
}

/** `payrollAggregate` outcome: totals when served, a reason when suppressed. */
export class StaffPayrollAggregateResponseDto {
  @ApiProperty({ type: String, enum: ['OK', 'SUPPRESSED'] }) status!: string;
  @ApiPropertyOptional({
    type: 'integer',
    description: 'Present when status is OK',
  })
  employeeCount?: number;
  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'string' },
    description: 'Exact net total per currency; present when status is OK',
  })
  totals?: Record<string, string>;
  @ApiPropertyOptional({
    type: String,
    enum: ['SMALL_COHORT'],
    description: 'Present when status is SUPPRESSED',
  })
  reason?: string;
}

/** One line of a payslip (`payslipFor`). */
export class StaffPayrollPayslipLineDto {
  @ApiProperty({ type: String, enum: LINE_KINDS }) kind!: string;
  @ApiProperty({ type: String, description: EXACT }) amount!: string;
  @ApiProperty({ type: String, nullable: true }) ruleId!: string | null;
  @ApiProperty({ type: String }) sourceRef!: string;
}

/** `payslipFor` (payroll-documents.ts). */
export class StaffPayrollPayslipResponseDto {
  @ApiProperty({ type: String, enum: ['PAYSLIP'] }) kind!: string;
  @ApiProperty({ type: String }) employeeId!: string;
  @ApiProperty({ type: String }) runId!: string;
  @ApiProperty({ type: 'integer' }) runVersion!: number;
  @ApiProperty({ type: String }) currency!: string;
  @ApiProperty({ type: String }) calculationDigest!: string;
  @ApiProperty({ type: [StaffPayrollPayslipLineDto] })
  lines!: StaffPayrollPayslipLineDto[];
  @ApiProperty({ type: String }) contentDigest!: string;
}

/** One initiated instruction in the restricted recovery view. */
export class StaffPayrollRecoveryInstructionDto {
  @ApiProperty({ type: String }) instructionId!: string;
  @ApiProperty({ type: String }) employeeId!: string;
  @ApiProperty({ type: String, description: EXACT }) amount!: string;
  @ApiProperty({ type: String }) currency!: string;
  @ApiProperty({ type: String, enum: PAYMENT_STATES }) state!: string;
}

/** `PayrollRecoveryService.instructionStates`. */
export class StaffPayrollRecoveryResponseDto {
  @ApiProperty({ type: String }) runId!: string;
  @ApiProperty({ type: [StaffPayrollRecoveryInstructionDto] })
  instructions!: StaffPayrollRecoveryInstructionDto[];
}

/** `employeeSafeRecovery`: the follow-up a returned payment triggers. */
export class StaffPayrollRecoveryActionDto {
  @ApiProperty({ type: String, enum: ['EMPLOYEE_SAFE_RECOVERY'] })
  action!: string;
  @ApiProperty({ type: String }) employeeId!: string;
  @ApiProperty({ type: String }) instructionId!: string;
}

/** `PayrollPaymentService.recordReturn`. */
export class StaffPayrollReturnResponseDto {
  @ApiProperty({ type: String }) instructionId!: string;
  @ApiProperty({ type: Boolean }) replay!: boolean;
  @ApiProperty({ type: String, enum: PAYMENT_STATES }) state!: string;
  @ApiProperty({ type: 'integer', description: 'Facts in the ledger' })
  facts!: number;
  @ApiProperty({ type: StaffPayrollRecoveryActionDto, nullable: true })
  recovery!: StaffPayrollRecoveryActionDto | null;
}

/** `PayrollReconciliationService.recordReconciliation`. */
export class StaffPayrollReconciliationResponseDto {
  @ApiProperty({ type: String }) instructionId!: string;
  @ApiProperty({ type: Boolean }) replay!: boolean;
  @ApiProperty({ type: String, enum: PAYMENT_STATES }) state!: string;
}

/** A linked correction version (`appendCorrection`, `hydrateVersions`). */
export class StaffPayrollCorrectionVersionDto {
  @ApiProperty({ type: String }) runId!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, nullable: true }) parentRunId!: string | null;
  @ApiProperty({ type: String, description: EXACT }) approvedNet!: string;
  @ApiProperty({ type: String }) currency!: string;
  @ApiProperty({ type: String }) correctionId!: string;
  @ApiPropertyOptional({ type: String }) requestDigest?: string;
  @ApiProperty({ type: String, enum: ['PENDING', 'APPROVED'] })
  status!: string;
  @ApiPropertyOptional({ type: String }) preparerId?: string;
  @ApiPropertyOptional({ type: String }) approverId?: string;
}

/** `HeadroomReport`: remaining payable value against the payable version. */
export class StaffPayrollHeadroomDto {
  @ApiProperty({ type: String }) currency!: string;
  @ApiProperty({ type: String, description: EXACT }) approvedNet!: string;
  @ApiProperty({ type: String, description: EXACT }) committed!: string;
  @ApiProperty({ type: String, description: EXACT }) remaining!: string;
  @ApiProperty({ type: String, description: EXACT }) returnedReleased!: string;
}

/** `PayrollCorrectionService.recordCorrection`. */
export class StaffPayrollCorrectionResponseDto {
  @ApiProperty({ type: StaffPayrollCorrectionVersionDto })
  version!: StaffPayrollCorrectionVersionDto;
  @ApiProperty({ type: Boolean }) replay!: boolean;
  @ApiProperty({ type: StaffPayrollHeadroomDto })
  headroom!: StaffPayrollHeadroomDto;
}
