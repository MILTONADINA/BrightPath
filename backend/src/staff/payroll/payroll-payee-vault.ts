import { Injectable } from '@nestjs/common';
import { EncryptionService } from '../../common/encryption.service';

const SEALED_PREFIX = 'enc:v1:';

/**
 * Payroll documents (bank-file bytes and payslips) are sealed (AES-256-GCM, the
 * shared EncryptionService) wherever they are held at rest and opened only
 * inside the process that serves them (FR-027). An unsealed value at rest is
 * refused. No payee account is stored (D29-NOPAYEE-001); the name is kept.
 */
@Injectable()
export class PayrollPayeeVault {
  constructor(private readonly encryption: EncryptionService) {}

  seal(account: string): string {
    return `${SEALED_PREFIX}${this.encryption.encrypt(account)}`;
  }

  open(sealed: string): string {
    if (!sealed.startsWith(SEALED_PREFIX)) {
      throw new Error('payroll payee data is not sealed');
    }
    return this.encryption.decrypt(sealed.slice(SEALED_PREFIX.length));
  }
}
