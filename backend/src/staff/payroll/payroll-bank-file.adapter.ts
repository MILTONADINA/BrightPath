import { Injectable } from '@nestjs/common';
import { BankExportOutcome, generateBankExport } from './payroll-documents';

export type PayrollBankFileRequest = Parameters<typeof generateBankExport>[0];

/**
 * Bank-file rendering port (FR-003, FR-015). Only the sandbox adapter exists
 * here. A live bank or payment provider adapter is not admitted by this code;
 * it needs its own approved, profile-enabled binding. Rendering has no payment,
 * acceptance or settlement effect.
 */
export abstract class PayrollBankFileAdapter {
  abstract render(input: PayrollBankFileRequest): BankExportOutcome;
}

@Injectable()
export class SandboxBankFileAdapter extends PayrollBankFileAdapter {
  render(input: PayrollBankFileRequest): BankExportOutcome {
    return generateBankExport(input);
  }
}
