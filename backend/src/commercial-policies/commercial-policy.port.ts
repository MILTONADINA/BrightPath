import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

export const COMMERCIAL_POLICY_AUTHORITY = Symbol(
  'COMMERCIAL_POLICY_AUTHORITY',
);

export type CommercialPolicyStep = 'draft' | 'publish' | 'read';

/** Draft needs the manage operation, publish the approve operation, read
 * either. Both are platform control-plane authority; `request` is the acting
 * HTTP request a write reads its step-up from. */
export interface CommercialPolicyAuthority {
  assert(
    actorId: string,
    step: CommercialPolicyStep,
    request?: Request,
  ): Promise<void>;
}

export const authorityRequired = (reason: string, capability?: string) =>
  new DomainException(
    ErrorCode.CAPABILITY_REQUIRED,
    'This commercial policy step is not available to you',
    { reason, ...(capability ? { capability } : {}) },
  );

/** Grants nothing; the service is built with it wherever no authority is. */
@Injectable()
export class RefusingCommercialPolicyAuthority implements CommercialPolicyAuthority {
  assert(): Promise<void> {
    return Promise.reject(authorityRequired('authority_not_bound'));
  }
}
