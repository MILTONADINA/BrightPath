import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

export const COMMERCIAL_POLICY_FAMILIES = {
  cancellation: 'cancellation',
  subscription: 'subscription',
} as const;
export type CommercialPolicyFamily = keyof typeof COMMERCIAL_POLICY_FAMILIES;

export const COMMERCIAL_POLICY_AUTHORITY = Symbol(
  'COMMERCIAL_POLICY_AUTHORITY',
);

/** The module capability (draft, read) and the second platform operator
 * (publish, with step-up). Both are platform control-plane authority. */
export interface CommercialPolicyAuthority {
  assert(
    actorId: string,
    family: CommercialPolicyFamily,
    step: 'draft' | 'publish' | 'read',
  ): Promise<void>;
}

export const authorityRequired = (reason: string) =>
  new DomainException(
    ErrorCode.CAPABILITY_REQUIRED,
    'This commercial policy step is not available to you',
    { reason },
  );

/** The default binding: nobody, until the capability owner binds one. */
@Injectable()
export class RefusingCommercialPolicyAuthority implements CommercialPolicyAuthority {
  assert(): Promise<void> {
    return Promise.reject(authorityRequired('authority_not_bound'));
  }
}
