import { Injectable } from '@nestjs/common';
import { EncryptionService } from '../../common/encryption.service';

const SEALED_PREFIX = 'enc:v1:';

/**
 * Payee bank-account data is sealed (AES-256-GCM, the shared EncryptionService)
 * wherever a payroll run is held at rest and opened only inside the process
 * that renders a bank file (FR-027). An unsealed value at rest is refused.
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
