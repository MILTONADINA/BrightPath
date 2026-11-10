import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';

/** Swagger contract for POST payroll/runs/:runId/calculations (FR-012). */
export const ApiPayrollCalculate = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Calculate exact lines; approves, pays and issues nothing (FR-012)',
    }),
    ApiResponse({
      status: 201,
      description: 'Calculation result with non-effects',
    }),
  );

/** Swagger contract for POST payroll/runs/:runId/instructions (FR-016). */
export const ApiPayrollCreateInstructions = () =>
  ApiOperation({
    summary:
      'Create per-employee instructions and attempt each once under one intent (FR-016)',
  });

/** Swagger contract for GET payroll/runs/:runId/employees/:employeeId/payslip (FR-024). */
export const ApiPayrollPayslip = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Scoped payslip for the employee concerned or a payroll grant (FR-024)',
    }),
    ApiResponse({ status: 200, description: 'Scoped payslip' }),
    ApiResponse({
      status: 404,
      description: 'Not found or not visible to caller',
    }),
  );
