import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Verifies the BFF-issued provider subject proof and returns the subject it
 * binds. How the proof is issued and verified is not specified (open
 * question), so the only bound implementation refuses: provisioning stays
 * disabled until a verifier adapter is approved. No live provider key is used.
 */
export interface ProvisioningSubjectVerifier {
  verify(proof: string): Promise<{ subject: string }>;
}

export const PROVISIONING_SUBJECT_VERIFIER = Symbol(
  'PROVISIONING_SUBJECT_VERIFIER',
);

@Injectable()
export class UnboundProvisioningSubjectVerifier
  implements ProvisioningSubjectVerifier
{
  verify(_proof: string): Promise<{ subject: string }> {
    return Promise.reject(
      new DomainException(
        ErrorCode.TENANT_PROVISION_VERIFIER_UNAVAILABLE,
        'Provider subject verification is not configured',
      ),
    );
  }
}
