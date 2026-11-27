import { applyDecorators } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import {
  StaffPayrollApprovalResponseDto,
  StaffPayrollInstructionsCreatedResponseDto,
  StaffPayrollPaymentSummaryResponseDto,
  StaffPayrollSourceChangeResponseDto,
} from '../dto/staff-payroll-response.dto';

/** Operation summary plus the declared success schema of each payroll route. */
export const ApiPayrollSourceChangeCreated = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Report a source change; invalidates approvals (FR-002)',
    }),
    ApiCreatedResponse({
      description: 'No-op, or the closed run and its linked successor',
      type: StaffPayrollSourceChangeResponseDto,
    }),
  );

export const ApiPayrollApprovalCreated = () =>
  applyDecorators(
    ApiOperation({ summary: 'Approve the exact calculated run (FR-001)' }),
    ApiCreatedResponse({
      description: 'The approval (replay true when already approved)',
      type: StaffPayrollApprovalResponseDto,
    }),
  );

export const ApiPayrollInstructionsCreated = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Create per-employee instructions and attempt each once under one intent (FR-016)',
    }),
    ApiCreatedResponse({
      description: 'Instruction counts',
      type: StaffPayrollInstructionsCreatedResponseDto,
    }),
  );

export const ApiPayrollAcceptanceCreated = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Record authenticated sandbox batch acceptance (FR-029, FR-030)',
    }),
    ApiCreatedResponse({
      description: 'Payment summary after acceptance',
      type: StaffPayrollPaymentSummaryResponseDto,
    }),
  );

export const ApiPayrollPaymentSummaryOk = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Instructed, accepted and settled value kept distinct (FR-030)',
    }),
    ApiOkResponse({
      description: 'Per-currency payment summary',
      type: StaffPayrollPaymentSummaryResponseDto,
    }),
  );
